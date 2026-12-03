import { NextRequest, NextResponse } from "next/server";
import { toggleTenderBookmark } from "@/lib/store";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleBookmark(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  let explicitValue: boolean | undefined;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { bookmarked?: unknown };
      if (typeof body.bookmarked === "boolean") {
        explicitValue = body.bookmarked;
      }
    }
  } catch {
    // Allow empty body for simple toggle
  }

  const result = toggleTenderBookmark(id, explicitValue);
  if (!result) {
    return NextResponse.json(
      { error: "Tender not found", id },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      tender: result.tender,
      bookmarkedCount: result.bookmarkedCount,
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleBookmark(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return handleBookmark(request, context);
}
