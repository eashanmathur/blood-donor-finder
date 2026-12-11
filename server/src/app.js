const { notFound, errorHandler } = require("./middleware/errorHandler");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: "ok",
    database: dbConnected ? "connected" : "disconnected",
  });
});
app.use(notFound);
app.use(errorHandler);
module.exports = app;