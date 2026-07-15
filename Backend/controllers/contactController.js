const https = require("https");

function submitContact(req, res) {
  const accessKey = process.env.WEB3FORMS_ACCESS_KEY;

  if (!accessKey) {
    return res.status(500).json({ success: false, message: "Contact form is not configured." });
  }

  const { name, email, phone, message, subject } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({ success: false, message: "Name, email, and message are required." });
  }

  const payload = JSON.stringify({
    access_key: accessKey,
    name: String(name).trim(),
    email: String(email).trim(),
    phone: phone ? String(phone).trim() : "",
    message: String(message).trim(),
    subject: subject ? String(subject).trim() : "New Message from Pentecostal Faith Ministries",
  });

  const request = https.request(
    {
      hostname: "api.web3forms.com",
      path: "/submit",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
      },
    },
    (response) => {
      let data = "";

      response.on("data", (chunk) => {
        data += chunk;
      });

      response.on("end", () => {
        let parsed;
        try {
          parsed = JSON.parse(data || "{}");
        } catch {
          return res.status(502).json({ success: false, message: "Invalid response from form service." });
        }

        if (response.statusCode >= 200 && response.statusCode < 300 && parsed.success) {
          return res.json({ success: true, message: "Message sent successfully." });
        }

        return res.status(502).json({
          success: false,
          message: parsed.message || "Unable to submit form right now.",
        });
      });
    }
  );

  request.on("error", (err) => {
    console.error("Contact form proxy error:", err);
    return res.status(502).json({ success: false, message: "Unable to submit form right now." });
  });

  request.write(payload);
  request.end();
}

module.exports = {
  submitContact,
};
