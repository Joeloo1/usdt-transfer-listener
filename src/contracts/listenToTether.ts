import dotenv from "dotenv";
import { ethers } from "ethers";
import { EventEmitter } from "events";
import usdtAbi from "../../usdtABI.json";
import prisma from "../lib/prisma";

dotenv.config();

export const transferEmitter = new EventEmitter();

export async function startListener() {
  const usdtAddress = process.env.USDT_CONTRACT_ADDRESS!;
  const wsUrl = process.env.ALCHEMY_WEBSOCKET!;

  const provider = new ethers.WebSocketProvider(wsUrl);

  const contract = new ethers.Contract(usdtAddress, usdtAbi, provider);

  console.log("🟢 Listening for USDT Transfer events (Buffered)...");

  let transferBuffer: any[] = [];
  let isShuttingDown = false;

  const handleTransfer = async (
    from: string,
    to: string,
    value: any,
    event: any,
  ) => {
    if (isShuttingDown) return;

    const transfer = {
      from,
      to,
      value: ethers.formatUnits(value, 6), // USDT has 6 decimals
      txHash: event.log.transactionHash,
      blockNumber: event.log.blockNumber,
    };

    transferEmitter.emit("newTransfer", transfer);

    transferBuffer.push(transfer);
  };

  contract.on("Transfer", handleTransfer);

  const flushInterval = setInterval(async () => {
    if (transferBuffer.length === 0) return;

    const batch = [...transferBuffer];
    transferBuffer = []; // Reset buffer

    try {
      console.log(`📥 Bulk inserting ${batch.length} transfers...`);
      await prisma.transfer.createMany({
        data: batch,
        skipDuplicates: true,
      });
    } catch (err) {
      console.error("❌ Failed to bulk save transfers:", err);
    }
  }, 2000);

  provider.on("error", (err: Error) => {
    console.error("⚠️  Provider error:", err.message);
  });

  return {
    async stopListener() {
      console.log("🛑 Stopping USDT listener...");
      isShuttingDown = true;
      clearInterval(flushInterval);
      await contract.removeAllListeners("Transfer");
      provider.destroy();
      console.log("✅ USDT listener stopped cleanly.");
    },
  };
}
