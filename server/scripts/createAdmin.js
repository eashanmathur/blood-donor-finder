const mongoose = require("mongoose");
const User = require("../src/models/User");

async function main() {
  const [email, password] = process.argv.slice(2);
  if (!email || !password) {
    console.log("Usage: npm run create-admin -- <email> <password>");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log("A user with that email already exists");
  } else {
    await User.create({
      name: "Admin",
      email,
      password,
      phone: "9000000000",
      city: "jaipur",
      role: "admin",
    });
    console.log(`Admin created: ${email}`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
