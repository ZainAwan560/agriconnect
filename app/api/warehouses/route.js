import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Warehouse from "@/models/Warehouse";
import Stock from "@/models/Stock";
import User from "@/models/User";

// User register karna lazmi hai — populate ke liye (warna
// MissingSchemaError, request 500; /api/listings wala bug).
void User;

// GET /api/warehouses — saare warehouses + unka live stock.
export async function GET() {
  await connectDB();
  const warehouses = await Warehouse.find({}).lean();
  const stock = await Stock.find({}).populate("owner", "name").lean();
  return NextResponse.json({ warehouses, stock });
}
