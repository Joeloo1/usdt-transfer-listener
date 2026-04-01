import { Request, Response } from "express";
import prisma from "../lib/prisma";
import { transferEmitter } from "../contracts/listenToTether";

export const getTransfer = async (req: Request, res: Response) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit as string) || 20),
    );
    const skip = (page - 1) * limit;

    const [transfers, total] = await Promise.all([
      prisma.transfer.findMany({
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.transfer.count(),
    ]);

    res.json({
      data: transfers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error("Error fetching transfers:", err);
    res.status(500).json({ error: "Failed to fetch transfers" });
  }
};

export const getTransferStat = async (_req: Request, res: Response) => {
  try {
    const totalTransfers = await prisma.transfer.count();

    const allValues = await prisma.transfer.findMany({
      select: { value: true },
    });

    const totalVolume = allValues.reduce(
      (sum: number, t: { value: string }) => sum + parseFloat(t.value),
      0,
    );

    const topSenders = await prisma.transfer.groupBy({
      by: ["from"],
      _count: { from: true },
      orderBy: { _count: { from: "desc" } },
      take: 5,
    });

    res.json({
      totalTransfers,
      totalVolume: totalVolume.toFixed(6),
      topSenders: topSenders.map(
        (s: { from: string; _count: { from: number } }) => ({
          address: s.from,
          transferCount: s._count.from,
        }),
      ),
    });
  } catch (err) {
    console.error("Error fetching stats:", err);
    res.status(500).json({ error: "Failed to fetch stats" });
  }
};

export const getTransferLive = (req: Request, res: Response) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  res.write(": connected\n\n");

  const onTransfer = (transfer: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(transfer)}\n\n`);
  };

  transferEmitter.on("newTransfer", onTransfer);

  req.on("close", () => {
    transferEmitter.off("newTransfer", onTransfer);
    res.end();
  });
};

export const getTransferByTxHash = async (req: Request, res: Response) => {
  try {
    const transfer = await prisma.transfer.findUnique({
      where: { txHash: req.params.txHash as string },
    });

    if (!transfer) {
      res.status(404).json({ error: "Transfer not found" });
      return;
    }

    res.json(transfer);
  } catch (err) {
    console.error("Error fetching transfer:", err);
    res.status(500).json({ error: "Failed to fetch transfer" });
  }
};

export const getTransferByAddress = async (req: Request, res: Response) => {
  try {
    const address = req.params.address as string;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit as string) || 20),
    );
    const skip = (page - 1) * limit;

    const where = {
      OR: [{ from: address }, { to: address }],
    };

    const [transfers, total] = await Promise.all([
      prisma.transfer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.transfer.count({ where }),
    ]);

    res.json({
      address,
      data: transfers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error("Error fetching address transfers:", err);
    res.status(500).json({ error: "Failed to fetch transfers for address" });
  }
};
