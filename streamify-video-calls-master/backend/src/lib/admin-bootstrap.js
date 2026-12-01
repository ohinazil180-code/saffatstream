import User from "../models/User.js";

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export async function provisionAdminAccount() {
  const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email && !password) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required in production");
    }
    console.warn("Admin setup skipped: configure ADMIN_EMAIL and ADMIN_PASSWORD to provision the administrator account.");
    return;
  }
  if (!isValidEmail(email) || typeof password !== "string" || password.length < 12 || password.length > 128 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("ADMIN_EMAIL must be valid and ADMIN_PASSWORD must be 12–72 characters");
  }

  let account = await User.findOne({ email }).select("+password +isAdmin");
  if (account) {
    if (!(await account.matchPassword(password))) {
      throw new Error("ADMIN_PASSWORD must match the existing account password for ADMIN_EMAIL");
    }
    if (!account.isAdmin) {
      account.isAdmin = true;
      await account.save();
    }
    return;
  }

  try {
    await User.create({
      email,
      fullName: String(process.env.ADMIN_NAME || "Streamify Admin").trim().slice(0, 80) || "Streamify Admin",
      password,
      isAdmin: true,
      isOnboarded: true,
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    account = await User.findOne({ email }).select("+password +isAdmin");
    if (!account || !(await account.matchPassword(password))) {
      throw new Error("Could not safely provision ADMIN_EMAIL; verify its existing account password");
    }
    if (!account.isAdmin) {
      account.isAdmin = true;
      await account.save();
    }
  }
}
