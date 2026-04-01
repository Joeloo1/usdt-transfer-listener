import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import transferRoutes from "./routes/transfers.routes";
import { startListener } from "./contracts/listenToTether";
import prisma from "./lib/prisma";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.use("/transfers", transferRoutes);

const server = app.listen(PORT, async () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);

  let listenerControls: { stopListener: () => Promise<void> } | undefined;

  try {
    listenerControls = await startListener();
  } catch (err) {
    console.error("❌ Failed to start event listener:", err);
  }

  const shutdown = async (signal: string) => {
    console.log(`🛑 Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      console.log("✅ HTTP server closed.");
      if (listenerControls) {
        await listenerControls.stopListener();
      }
      await prisma.$disconnect();
      console.log("✅ Prisma disconnected.");

      process.exit(0);
    });

    setTimeout(() => {
      console.error("⚠️  Shutdown timed out, forcing exit.");
      process.exit(1);
    }, 10000);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
});
