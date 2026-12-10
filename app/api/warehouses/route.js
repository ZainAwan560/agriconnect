import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Warehouse from "@/models/Warehouse";
import Stock from "@/models/Stock";

// GET /api/warehouses — saare warehouses + unka live stock.
export async function GET() {
  await connectDB();
  const warehouses = await Warehouse.find({}).lean();
  const stock = await Stock.find({}).populate("owner", "name").lean();
  return NextResponse.json({ warehouses, stock });
}
