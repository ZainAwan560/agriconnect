// Shared order creation — Buy Now, accepted bid aur Urgent Sale
// auto-accept teeno yahin se order banate hain taake har raaste par
// Buyer order, Farmer order aur Loader delivery job hamesha saath
// banein (koi raasta adhoora na rahe).
import Order from "@/models/Order";
import Delivery from "@/models/Delivery";
import Notification from "@/models/Notification";
import TransportRequest from "@/models/TransportRequest";
import User from "@/models/User";
import Warehouse from "@/models/Warehouse";
import Stock from "@/models/Stock";

export async function createOrderForListing({
  listing,
  buyerId,
  quantityKg,
  totalAmount,
  source,
  paymentMethod = "Cash on Delivery",
  delivery = {},
  loaderId = null,
}) {
  const qty = Math.max(1, Math.min(Number(quantityKg) || listing.quantityKg, listing.quantityKg));
  const sellerId = listing.seller?._id || listing.seller;
  const seller = await User.findById(sellerId).select("name address city").lean();
  let warehouse = null;
  if (listing.warehouse) {
    warehouse = await Warehouse.findById(listing.warehouse).lean();
  }
  const fromWarehouse = Boolean(warehouse);
  const deliveryAddress =
    delivery.address ||
    [delivery.city, delivery.phone].filter(Boolean).join(" · ") ||
    "";
  const order = await Order.create({
    listing: listing._id,
    seller: sellerId,
    buyer: buyerId,
    crop: listing.crop,
    quantityKg: qty,
    totalAmount,
    source,
    paymentMethod,
    paymentStatus: "held",
    pickupSource: fromWarehouse ? "warehouse" : "seller",
    warehouse: fromWarehouse ? warehouse._id : null,
    pickupName: fromWarehouse ? warehouse.name : seller?.name || "",
    pickupAddress: fromWarehouse
      ? warehouse.address || warehouse.city || ""
      : seller?.address || listing.city || "",
    deliveryAddress,
    deliveryName: delivery.name || "",
    deliveryCity: delivery.city || "",
    deliveryPhone: delivery.phone || "",
    loader: loaderId || null,
  });

  // Stock ghatao: poori quantity bik gayi to Sold, warna baaki
  // quantity Marketplace par live rehti hai.
  if (qty >= listing.quantityKg) {
    listing.status = "sold";
    listing.quantityKg = 0;
  } else {
    listing.quantityKg -= qty;
  }
  await listing.save();
  // Crop warehouse stock mein thi to wahan se bhi utni quantity
  // ghat jaye — stock hamesha asal ke barabar rahe.
  if (fromWarehouse) {
    try {
      const rows = await Stock.find({ warehouse: warehouse._id, crop: listing.crop }).sort({ createdAt: 1 });
      let left = qty;
      for (const row of rows) {
        if (left <= 0) break;
        const take = Math.min(row.quantityKg, left);
        row.quantityKg -= take;
        left -= take;
        if (row.quantityKg <= 0) await row.deleteOne();
        else await row.save();
      }
    } catch { /* stock sync best-effort hai, order nahi rukna chahiye */ }
  }

  // Loader job — order ke saath hi Loader portal ke Open Jobs mein.
  let fee = 0;
  if (loaderId) {
    const loader = await User.findById(loaderId).select("ratePerKg").lean();
    fee = (loader?.ratePerKg || 0) * qty;
  }
  const job = await Delivery.create({
    order: order._id,
    listing: listing._id,
    crop: listing.crop,
    quantityKg: qty,
    fromCity: listing.city,
    toCity: delivery.city || "",
    pickupAddress: order.pickupAddress,
    deliveryAddress,
    fee,
    loader: loaderId || null,
    status: "available",
  });
  if (loaderId) {
    await TransportRequest.create({
      order: order._id,
      delivery: job._id,
      buyer: buyerId,
      requesterRole: "buyer",
      crop: listing.crop,
      quantityKg: qty,
      loader: loaderId,
      ratePerKg: qty ? Math.round(fee / qty) : 0,
      fee,
      pickupAddress: order.pickupAddress,
      deliveryAddress,
      status: "pending",
    });
    await Notification.create({
      user: loaderId,
      title: "New Transport Request",
      message: `${listing.crop} (${qty.toLocaleString()} kg) ${listing.city} se ${delivery.city || "buyer"} tak pohanchana hai. Loader portal mein Accept karein.`,
      kind: "transport",
      order: order._id,
    });
  } else {
    const loaders = await User.find({ role: "loader", status: "active" }).select("_id").lean();
    if (loaders.length) {
      await Notification.insertMany(
        loaders.map((l) => ({
          user: l._id,
          title: "New Delivery Job",
          message: `${listing.crop} (${qty.toLocaleString()} kg) — pickup ${order.pickupAddress || listing.city}, deliver ${deliveryAddress || delivery.city || "buyer"}. Open Jobs mein Accept karein.`,
          kind: "transport",
          order: order._id,
        }))
      );
    }
  }

  await Notification.create({
    user: sellerId,
    title: source === "urgent" ? "Urgent Sale — Auto Accepted!" : "New Order!",
    message: `${listing.crop} (${qty.toLocaleString()} kg) bik gayi — Rs. ${Number(totalAmount).toLocaleString()}. Payment held hai, delivery par release hogi.`,
    kind: "order",
    order: order._id,
  });
  await Notification.create({
    user: buyerId,
    title: "Order Confirmed",
    message: `${listing.crop} (${qty.toLocaleString()} kg) ka order confirm ho gaya — Rs. ${Number(totalAmount).toLocaleString()} held hai. Loader job bhej di gayi hai.`,
    kind: "order",
    order: order._id,
  });
  return { order, delivery: job };
}
