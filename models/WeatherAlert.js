import mongoose from "mongoose";

const WeatherAlertSchema = new mongoose.Schema(
  {
    city: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, default: "" },
    severity: { type: String, enum: ["info", "warning", "danger"], default: "info" },
  },
  { timestamps: true }
);

export default mongoose.models.WeatherAlert ||
  mongoose.model("WeatherAlert", WeatherAlertSchema);
