import mongoose from "mongoose";

const connectDb = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI is required");
  }

  await mongoose.connect(uri, {
    dbName: process.env.MONGO_DB_NAME || "TheReadingRetreat",
  });
  console.log("Connected to mongodb");
};

export const isMongoReady = () => mongoose.connection.readyState === 1;

export default connectDb;
