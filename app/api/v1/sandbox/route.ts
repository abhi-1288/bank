import { NextResponse } from "next/server";

function persistenceUnavailable() {
  return NextResponse.json(
    {
      error: {
        code: "WORKFLOW_NOT_PERSISTED",
        message: "This legacy sandbox endpoint is disabled until its workflows use PostgreSQL repositories.",
      },
    },
    { status: 503 },
  );
}

export async function GET() {
  return persistenceUnavailable();
}

export async function POST() {
  return persistenceUnavailable();
}
