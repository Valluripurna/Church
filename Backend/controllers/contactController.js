const { getDB } = require("../config/database");
const { STATUS } = require("../config/roles");
const { sendContactNotificationToAdmins } = require("../utils/email");

async function submitContact(req, res) {
  try {
    const { name, email, phone, message, subject, prayerType } = req.body || {};

    if (!name || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and message are required.",
      });
    }

    const payload = {
      name: String(name).trim(),
      email: String(email).trim(),
      phone: phone ? String(phone).trim() : "",
      message: String(message).trim(),
      subject: subject
        ? String(subject).trim()
        : "New Message from Pentecost Faith Ministries",
      prayerType: prayerType ? String(prayerType).trim() : "",
    };

    const db = getDB();
    const admins = await db
      .collection("admins")
      .find(
        { status: STATUS.ACTIVE },
        { projection: { email: 1, fullName: 1 } }
      )
      .toArray();

    const adminEmails = [
      ...new Set(
        admins
          .map((a) => (a.email || "").toLowerCase().trim())
          .filter(Boolean)
      ),
    ];

    if (adminEmails.length === 0) {
      return res.status(500).json({
        success: false,
        message: "No active admins are available to receive this message.",
      });
    }

    await sendContactNotificationToAdmins(adminEmails, payload);

    return res.json({
      success: true,
      message: "Message sent successfully.",
    });
  } catch (err) {
    console.error("Contact form error:", err);
    return res.status(500).json({
      success: false,
      message: "Unable to submit form right now.",
    });
  }
}

module.exports = {
  submitContact,
};
