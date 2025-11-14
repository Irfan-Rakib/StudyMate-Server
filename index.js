// server.js
const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();
const admin = require("firebase-admin");

const serviceAccount = require("./ServiceKey.json");
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const app = express();
app.use(cors());
app.use(express.json());

const port = 3000;

// ----------------------
// MongoDB Connection
// ----------------------
const uri = `mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.kvdsln8.mongodb.net/?retryWrites=true&w=majority`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// Optional: Firebase token verification middleware
const verifyToken = async (req, res, next) => {
  if (!req.headers.authorization) return next();
  const token = req.headers.authorization.split(" ")[1];
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.decodedUser = decoded;
    next();
  } catch (err) {
    return res.status(401).send({ success: false, message: "Unauthorized" });
  }
};

// ----------------------
// Server Run Function
// ----------------------
async function run() {
  try {
    await client.connect();
    console.log("MongoDB connected successfully!");

    const db = client.db("StudyMateDB");
    const modelCollection = db.collection("models");
    const requestCollection = db.collection("requests");

    // ----------------------
    // GET all partner profiles with optional search using $regex
    // ----------------------
    app.get("/models", async (req, res) => {
      try {
        const { search } = req.query;
        let query = {};
        if (search) {
          query = { name: { $regex: search, $options: "i" } };
        }
        const partners = await modelCollection.find(query).toArray();
        res.send(partners);
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // ----------------------
    // GET single partner profile
    // ----------------------
    app.get("/models/:id", async (req, res) => {
      try {
        const partner = await modelCollection.findOne({
          _id: new ObjectId(req.params.id),
        });
        if (!partner)
          return res.status(404).send({ success: false, message: "Not found" });
        res.send(partner);
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // ----------------------
    // Create partner profile
    // ----------------------
    app.post("/models", async (req, res) => {
      try {
        const data = req.body;
        const result = await modelCollection.insertOne({
          ...data,
          requestCount: 0, // initialize request count
        });
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Failed to save" });
      }
    });

    // ----------------------
    // Update partner profile
    // ----------------------
    app.put("/models/:id", async (req, res) => {
      try {
        const updatedData = req.body;
        const result = await modelCollection.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $set: updatedData }
        );
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Update failed" });
      }
    });

    // ----------------------
    // Delete partner profile
    // ----------------------
    app.delete("/models/:id", async (req, res) => {
      try {
        const result = await modelCollection.deleteOne({
          _id: new ObjectId(req.params.id),
        });
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Delete failed" });
      }
    });

    // ----------------------
    // Send partner request (with message) and increment requestCount
    // Prevent duplicate requests
    // ----------------------
    app.post("/requests", async (req, res) => {
      try {
        const { senderEmail, partnerId, message } = req.body;

        // Check duplicate
        const existingRequest = await requestCollection.findOne({
          senderEmail,
          partnerId,
        });

        if (existingRequest) {
          return res
            .status(400)
            .send({ success: false, message: "Request already sent" });
        }

        // Insert request
        const result = await requestCollection.insertOne({
          senderEmail,
          partnerId,
          message,
          createdAt: new Date(),
        });

        // Increment request count in partner document
        await modelCollection.updateOne(
          { _id: new ObjectId(partnerId) },
          { $inc: { requestCount: 1 } }
        );

        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Request failed" });
      }
    });

    // ----------------------
    // Get all requests sent by a user with partner info
    // ----------------------
    app.get("/my-requests", async (req, res) => {
      try {
        const { senderEmail } = req.query;
        if (!senderEmail)
          return res
            .status(400)
            .send({ success: false, message: "Email required" });

        const userRequests = await requestCollection
          .find({ senderEmail })
          .toArray();

        if (userRequests.length === 0)
          return res.send({ success: true, data: [] });

        const partnerIds = userRequests.map((r) => new ObjectId(r.partnerId));
        const partners = await modelCollection
          .find({ _id: { $in: partnerIds } })
          .toArray();

        const mergedData = userRequests.map((req) => {
          const partner = partners.find(
            (p) => p._id.toString() === req.partnerId
          );
          return { ...req, partner };
        });

        res.send({ success: true, data: mergedData });
      } catch (err) {
        console.error(err);
        res
          .status(500)
          .send({ success: false, message: "Failed to fetch requests" });
      }
    });

    // Test route
    app.get("/", (req, res) => res.send("StudyMate server running!"));
  } catch (err) {
    console.error(err);
  }
}

run().catch(console.dir);

app.listen(port, () =>
  console.log(`Server running on http://localhost:${port}`)
);
