const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion } = require("mongodb");

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

require("dotenv").config();
const admin = require("firebase-admin");
const serviceAccount = require("./ServiceKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

// MongoDB connection
const uri = `"mongodb+srv://${process.env.DB_USERNAME}:${process.env.DB_PASSWORD}@cluster0.kvdsln8.mongodb.net/?appName=Cluster0"`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();
    const db = client.db("StudyMateDB");
    const modelCollection = db.collection("models"); // Partner profiles
    const requestCollection = db.collection("requests"); // Partner requests

    // Get all partners
    app.get("/models", async (req, res) => {
      try {
        const partners = await modelCollection.find().toArray();
        res.send(partners);
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // Get partner by ID (string _id)
    app.get("/models/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const partner = await modelCollection.findOne({ _id: id });
        if (!partner)
          return res
            .status(404)
            .send({ success: false, message: "Partner not found" });
        res.send(partner);
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // Update partner count
    app.patch("/models/:id", async (req, res) => {
      try {
        const { id } = req.params;
        const { patnerCount } = req.body;

        const result = await modelCollection.updateOne(
          { _id: id },
          { $set: { patnerCount } }
        );

        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    // Save partner request
    app.post("/requests", async (req, res) => {
      try {
        const requestData = req.body; // { partnerId, partnerName, partnerEmail, userEmail }
        const result = await requestCollection.insertOne(requestData);
        res.send({ success: true, result });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Server error" });
      }
    });

    console.log("Server connected to MongoDB successfully!");
  } catch (err) {
    console.error(err);
  }
}

run().catch(console.dir);

// Test route
app.get("/", (req, res) => {
  res.send("StudyMate server running successfully!");
});

// Start server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
