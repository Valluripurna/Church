require("dotenv").config();
const { connectDB, getDB, closeDB } = require("../config/database");
const { ROLES, STATUS, createFullPermissions } = require("../config/roles");
const { hashPassword } = require("../utils/password");

const EMAIL = "pentecostalfaithministries07@gmail.com";
const NAME = "Pentecost Faith Ministries";
const DEFAULT_PASSWORD = "Admin@123"; // only if creating a new account

async function main() {
  await connectDB();
  const db = getDB();
  const now = new Date();
  const email = EMAIL.toLowerCase().trim();

  const superAdmin = await db.collection("admins").findOne({ role: ROLES.SUPER_ADMIN });
  const emailTaken = await db.collection("admins").findOne({ email });

  if (superAdmin) {
    if (emailTaken && String(emailTaken._id) !== String(superAdmin._id)) {
      console.error("Email already used by another admin:", emailTaken.role);
      process.exit(1);
    }
    await db.collection("admins").updateOne(
      { _id: superAdmin._id },
      { $set: { email, fullName: NAME, status: STATUS.ACTIVE, updatedAt: now } }
    );
    console.log("Updated existing Super Admin email to:", email);
    console.log("ID:", superAdmin._id.toString());
    console.log("(Password unchanged — use existing password or forgot-password)");
  } else if (emailTaken) {
    await db.collection("admins").updateOne(
      { _id: emailTaken._id },
      {
        $set: {
          role: ROLES.SUPER_ADMIN,
          status: STATUS.ACTIVE,
          permissions: createFullPermissions(),
          fullName: NAME,
          updatedAt: now,
        },
      }
    );
    console.log("Promoted existing admin to Super Admin:", email);
  } else {
    const hashed = await hashPassword(DEFAULT_PASSWORD);
    const result = await db.collection("admins").insertOne({
      fullName: NAME,
      email,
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
    console.log("Created new Super Admin");
    console.log("ID:", result.insertedId.toString());
    console.log("Email:", email);
    console.log("Temporary password:", DEFAULT_PASSWORD);
    console.log("Change it after first login.");
  }

  await closeDB();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
