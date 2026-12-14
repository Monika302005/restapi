const { connectMongoDb } = require("./connection");
const { createApp } = require("./app");

const PORT = Number(process.env.PORT) || 8000;
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/youtube-app-1";

const app = createApp();

async function startServer() {
  try {
    await connectMongoDb(MONGODB_URI);
    console.log("MongoDB Connected");

    app.listen(PORT, () => {
      console.log(`Server Started at PORT: ${PORT}`);
    });
  } catch (err) {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  }
}

startServer();
