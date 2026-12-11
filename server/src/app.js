const authRoutes = require("./routes/authRoutes");
const helmet = require("helmet");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: "ok",
    database: dbConnected ? "connected" : "disconnected",
  });
});
app.use("/api/auth", authRoutes);
app.use(notFound);
app.use(errorHandler);
module.exports = app;