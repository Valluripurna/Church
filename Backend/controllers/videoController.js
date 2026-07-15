const { ObjectId } = require("mongodb");
const { getDB } = require("../config/database");
const { createAuditLog } = require("../services/auditService");

async function listVideos(req, res) {
  try {
    const db = getDB();
    const videos = await db.collection("videos").find({}).sort({ dateRaw: -1 }).toArray();
    res.json({ videos });
  } catch (err) {
    console.error("Fetch videos error:", err);
    res.status(500).json({ message: "Unable to fetch videos." });
  }
}

async function createVideo(req, res) {
  try {
    const { title, videoUrl, channel, description, date, dateRaw } = req.body;
    if (!title || !videoUrl || !channel || !date || !dateRaw) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    const db = getDB();
    const result = await db.collection("videos").insertOne({
      title,
      videoUrl,
      channel,
      description: description || "",
      date,
      dateRaw,
      createdAt: new Date(),
    });

    const inserted = await db.collection("videos").findOne({ _id: result.insertedId });
    await createAuditLog(req, { action: "Sermon/video created", details: { title } });
    res.status(201).json({ message: "Video saved", video: inserted });
  } catch (err) {
    console.error("Save video error:", err);
    res.status(500).json({ message: "Unable to save video." });
  }
}

async function updateVideo(req, res) {
  try {
    const { id } = req.params;
    const { title, videoUrl, channel, description, date, dateRaw } = req.body;
    if (!title || !videoUrl || !channel || !date || !dateRaw) {
      return res.status(400).json({ message: "Missing required fields." });
    }

    const db = getDB();
    const result = await db.collection("videos").findOneAndUpdate(
      { _id: new ObjectId(id) },
      {
        $set: {
          title,
          videoUrl,
          channel,
          description: description || "",
          date,
          dateRaw,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" }
    );

    if (!result) return res.status(404).json({ message: "Video not found." });
    await createAuditLog(req, { action: "Sermon/video edited", details: { title } });
    res.json({ message: "Video updated", video: result });
  } catch (err) {
    console.error("Update video error:", err);
    res.status(500).json({ message: "Unable to update video." });
  }
}

async function deleteVideo(req, res) {
  try {
    const { id } = req.params;
    const db = getDB();
    const result = await db.collection("videos").findOneAndDelete({ _id: new ObjectId(id) });
    if (!result) return res.status(404).json({ message: "Video not found." });
    await createAuditLog(req, { action: "Sermon/video deleted", details: { title: result.title } });
    res.json({ message: "Video deleted" });
  } catch (err) {
    console.error("Delete video error:", err);
    res.status(500).json({ message: "Unable to delete video." });
  }
}

module.exports = { listVideos, createVideo, updateVideo, deleteVideo };
