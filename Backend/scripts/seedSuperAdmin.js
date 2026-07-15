require("dotenv").config();
const readline = require("readline/promises");
const { stdin: input, stdout: output } = require("process");
const { connectDB, getDB, closeDB } = require("../config/database");
const { ROLES, STATUS, createFullPermissions } = require("../config/roles");
const { hashPassword } = require("../utils/password");
const { isValidEmail } = require("../utils/validators");

async function main() {
  const rl = readline.createInterface({ input, output });

  try {
    const [argName, argEmail, argPassword] = process.argv.slice(2);
    const fullName = argName || (await rl.question("Full name: "));
    const email = argEmail || (await rl.question("Email: "));
    const password = argPassword || (await rl.question("Password: "));

    if (!isValidEmail(email)) {
      console.error("Invalid email format.");
      process.exit(1);
    }

    await connectDB();
    const db = getDB();

    const existing = await db.collection("admins").findOne({
      $or: [{ role: ROLES.SUPER_ADMIN }, { email: email.toLowerCase().trim() }],
    });

    if (existing?.role === ROLES.SUPER_ADMIN) {
      console.error("Super Admin already exists. Only one Super Admin is allowed.");
      process.exit(1);
    }
    if (existing) {
      console.error("An admin with this email already exists.");
      process.exit(1);
    }

    const hashed = await hashPassword(password);
    const now = new Date();

    const result = await db.collection("admins").insertOne({
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      password: hashed,
      role: ROLES.SUPER_ADMIN,
      status: STATUS.ACTIVE,
      permissions: createFullPermissions(),
      createdBy: null,
      inviteToken: null,
      inviteExpiry: null,
      resetToken: null,
      resetExpiry: null,
      profileImage: null,
      lastLogin: null,
      createdAt: now,
      updatedAt: now,
    });

    console.log("Super Admin created successfully!");
    console.log("ID:", result.insertedId.toString());
    console.log("Email:", email.toLowerCase().trim());
    console.log("Login at: http://localhost:3000/adminpage");
  } catch (error) {
    console.error("Seed error:", error);
    process.exit(1);
  } finally {
    rl.close();
    await closeDB();
  }
}

main();
