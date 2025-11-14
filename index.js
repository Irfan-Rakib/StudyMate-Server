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

    // -----------------------------------------------------
    // Get all partner profiles
    // -----------------------------------------------------
    app.get("/models", async (req, res) => {
      try {
        const partners = await modelCollection.find().toArray();
        res.send(partners);
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // -----------------------------------------------------
    // Get single partner profile by ObjectId
    // -----------------------------------------------------
    app.get("/models/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const partner = await modelCollection.findOne({
          _id: new ObjectId(id),
        });

        if (!partner) {
          return res
            .status(404)
            .send({ success: false, message: "Partner not found" });
        }

        res.send(partner);
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // -----------------------------------------------------
    // Create new partner profile
    // -----------------------------------------------------
    app.post("/models", async (req, res) => {
      try {
        const data = req.body;
        const result = await modelCollection.insertOne(data);
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Failed to save" });
      }
    });

    // -----------------------------------------------------
    // Update partner count
    // -----------------------------------------------------
    app.patch("/models/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const { partnerCount } = req.body;

        const result = await modelCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { partnerCount } }
        );

        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // -----------------------------------------------------
    // Send connection request
    // -----------------------------------------------------
    app.post("/requests", async (req, res) => {
      try {
        const requestData = req.body;
        const result = await requestCollection.insertOne(requestData);
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Request failed" });
      }
    });

    // app.delete("/models/:id", async (req, res) => {
    //   try {
    //     const id = req.params.id;
    //     const result = await modelCollection.deleteOne({
    //       _id: new ObjectId(id),
    //     });
    //     res.send({ success: true, result });
    //   } catch (err) {
    //     console.error(err);
    //     res.status(500).send({ success: false, message: "Delete failed" });
    //   }
    // });

    app.put("/models/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const updatedData = req.body;
        const result = await modelCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updatedData }
        );
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Update failed" });
      }
    });

    // Test Route
    app.get("/", (req, res) => {
      res.send("StudyMate server running!");
    });
  } catch (err) {
    console.error(err);
  }
}

run().catch(console.dir);

// Start Server
app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
