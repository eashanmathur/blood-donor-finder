const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 4000;

async function start() {
  try {
        if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
          throw new Error("JWT_SECRET must be set in server/.env and be at least 32 characters");
    }
    await connectDB();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  }
}

start();