const { ObjectId } = require("mongodb");
const { getDB } = require("../config/database");
const cloudinary = require("../config/cloudinary");
const { createAuditLog } = require("../services/auditService");

async function listGallery(req, res) {
  try {
    const db = getDB();
    const images = await db.collection("gallery").find({}).sort({ createdAt: -1 }).toArray();
    res.json({ images });
  } catch (err) {
    console.error("Fetch gallery error:", err);
    res.status(500).json({ message: "Unable to fetch gallery." });
  }
}

async function uploadGallery(req, res) {
  try {
    if (!req.files || !req.files.images) {
      return res.status(400).json({ message: "No images provided." });
    }

    const files = Array.isArray(req.files.images) ? req.files.images : [req.files.images];
    if (files.length === 0) {
      return res.status(400).json({ message: "No images provided." });
    }

    for (const file of files) {
      if (!file.mimetype || !file.mimetype.startsWith("image/")) {
        return res.status(400).json({ message: "Only image files are allowed." });
      }
    }

    const db = getDB();
    const galleryCollection = db.collection("gallery");
    const uploaded = [];

    for (const file of files) {
      let uploadStream;
      if (file.tempFilePath) {
        uploadStream = file.tempFilePath;
      } else {
        const base64 = file.data.toString("base64");
        uploadStream = `data:${file.mimetype};base64,${base64}`;
      }

      const result = await cloudinary.uploader.upload(uploadStream, {
        folder: "church/gallery",
        transformation: [{ width: "auto", crop: "scale", quality: "auto" }],
      });

      const doc = { src: result.secure_url, publicId: result.public_id, createdAt: new Date() };
      const insertResult = await galleryCollection.insertOne(doc);
      const saved = await galleryCollection.findOne({ _id: insertResult.insertedId });
      uploaded.push(saved);
    }

    await createAuditLog(req, { action: "Gallery images uploaded", details: { count: uploaded.length } });
    res.status(201).json({ message: `${uploaded.length} images uploaded.`, images: uploaded });
  } catch (err) {
    console.error("Gallery upload error:", err);
    res.status(500).json({ message: "Unable to upload images: " + err.message });
  }
}

async function deleteGallery(req, res) {
  try {
    const { id } = req.params;
    const db = getDB();
    const galleryCollection = db.collection("gallery");

    const image = await galleryCollection.findOne({ _id: new ObjectId(id) });
    if (!image) return res.status(404).json({ message: "Image not found." });

    if (image.publicId) await cloudinary.uploader.destroy(image.publicId);
    await galleryCollection.deleteOne({ _id: new ObjectId(id) });
    await createAuditLog(req, { action: "Gallery image deleted" });
    res.json({ message: "Image deleted." });
  } catch (err) {
    console.error("Delete gallery error:", err);
    res.status(500).json({ message: "Unable to delete image." });
  }
}

module.exports = { listGallery, uploadGallery, deleteGallery };
