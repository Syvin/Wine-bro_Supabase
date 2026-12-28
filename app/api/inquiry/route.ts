import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceSupabaseClient } from "@/lib/supabase";
import { appendInquiryToGoogleSheet } from "@/lib/google/sheets";
import type { InquiryInsert } from "@/types/database";
import { isTimeoutLikeError } from "@/lib/http/errors";

const inquirySchema = z.object({
	full_name: z
		.string()
		.trim()
		.min(2, "Name must be at least 2 characters long")
		.max(120, "Name must be 120 characters or fewer"),
	email: z
		.string()
		.trim()
		.email("Invalid email address")
		.max(254, "Email is too long"),
	wine_id: z.string().uuid("Invalid wine_id"),
	message: z
		.string()
		.trim()
		.min(1, "Message is required")
		.max(4000, "Message must be 4000 characters or fewer"),
});

function timeoutResponse() {
	return NextResponse.json(
		{ error: "Database timeout. Please retry.", code: "DB_TIMEOUT" },
		{ status: 504 }
	);
}

function serverErrorResponse() {
	return NextResponse.json(
		{ error: "We couldn't save your inquiry. Please try again later." },
		{ status: 500 }
	);
}

export async function POST(request: Request) {
	// Problems with the request itself are the visitor's to fix (400).
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
	}

	const parsed = inquirySchema.safeParse(body);
	if (!parsed.success) {
		return NextResponse.json(
			{
				error: "Validation failed",
				details: parsed.error.flatten(),
			},
			{ status: 400 }
		);
	}

	const payload: InquiryInsert = {
		full_name: parsed.data.full_name,
		email: parsed.data.email,
		wine_id: parsed.data.wine_id,
		message: parsed.data.message,
		status: "new",
	};

	// Anything that fails from here on is on our side (5xx), not the visitor's.
	try {
		const supabase = createServiceSupabaseClient();
		const { error } = await supabase.from("inquiries").insert(payload);

		if (error) {
			if (isTimeoutLikeError(error)) {
				return timeoutResponse();
			}

			// 23503: foreign key violation, i.e. wine_id doesn't match a wine.
			if (error.code === "23503") {
				return NextResponse.json({ error: "Unknown wine_id" }, { status: 400 });
			}

			console.error("Failed to insert inquiry", error);
			return serverErrorResponse();
		}
	} catch (error) {
		if (isTimeoutLikeError(error)) {
			return timeoutResponse();
		}

		console.error("Inquiry request failed", error);
		return serverErrorResponse();
	}

	try {
		await appendInquiryToGoogleSheet(payload);
	} catch (error) {
		console.error("Inquiry saved but Google Sheets sync failed", error);
		return NextResponse.json(
			{
				success: true,
				sheetSynced: false,
				warning: "Inquiry saved, but Google Sheets sync failed",
			},
			{ status: 201 }
		);
	}

	return NextResponse.json({ success: true }, { status: 201 });
}
