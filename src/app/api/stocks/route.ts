import { NextResponse } from "next/server";
import { fetchStockResearch } from "@/lib/stocks/service";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get("symbol") ?? "NVDA";
  const result = await fetchStockResearch(symbol);
  return NextResponse.json(result);
}

