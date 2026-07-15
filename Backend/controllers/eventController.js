const { ObjectId } = require("mongodb");
const { getDB } = require("../config/database");
const cloudinary = require("../config/cloudinary");
const { createAuditLog } = require("../services/auditService");

async function getEvent(req, res) {
  try {
    const db = getDB();
    const events = await db.collection("events").find({}).toArray();
    res.json({ event: events.length > 0 ? events[0] : null });
  } catch (err) {
    console.error("Fetch event error:", err);
    res.status(500).json({ message: "Unable to fetch event." });
  }
}

async function uploadEvent(req, res) {
  try {
    if (!req.files || !req.files.image) {
      return res.status(400).json({ message: "No image provided." });
    }

    const file = req.files.image;
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      return res.status(400).json({ message: "Only image files are allowed." });
    }

    const db = getDB();
    const eventsCollection = db.collection("events");
    const existing = await eventsCollection.findOne({});

    if (existing) {
      if (existing.publicId) await cloudinary.uploader.destroy(existing.publicId);
      await eventsCollection.deleteOne({ _id: existing._id });
    }

    let uploadStream;
    if (file.tempFilePath) {
      uploadStream = file.tempFilePath;
    } else {
      const base64 = file.data.toString("base64");
      uploadStream = `data:${file.mimetype};base64,${base64}`;
    }

    const result = await cloudinary.uploader.upload(uploadStream, {
      folder: "church/event",
      transformation: [{ width: "auto", crop: "scale", quality: "auto" }],
    });

    const doc = { image: result.secure_url, publicId: result.public_id, updatedAt: new Date() };
    const insertResult = await eventsCollection.insertOne(doc);
    const saved = await eventsCollection.findOne({ _id: insertResult.insertedId });

    await createAuditLog(req, { action: "Event image uploaded" });
    res.status(201).json({ message: "Event image saved.", event: saved });
  } catch (err) {
    console.error("Event upload error:", err);
    res.status(500).json({ message: "Unable to upload event image: " + err.message });
  }
}

async function deleteEvent(req, res) {
  try {
    const { id } = req.params;
    const db = getDB();
    const eventsCollection = db.collection("events");

    const event = await eventsCollection.findOne({ _id: new ObjectId(id) });
    if (!event) return res.status(404).json({ message: "Event not found." });

    if (event.publicId) await cloudinary.uploader.destroy(event.publicId);
    await eventsCollection.deleteOne({ _id: new ObjectId(id) });
    await createAuditLog(req, { action: "Event deleted" });
    res.json({ message: "Event deleted." });
  } catch (err) {
    console.error("Delete event error:", err);
    res.status(500).json({ message: "Unable to delete event." });
  }
}

module.exports = { getEvent, uploadEvent, deleteEvent };
