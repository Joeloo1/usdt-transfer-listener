import { Router } from "express";
import {
  getTransfer,
  getTransferStat,
  getTransferLive,
  getTransferByTxHash,
  getTransferByAddress,
} from "../controller/transfer.controller";

const router = Router();

router.get("/", getTransfer);
router.get("/stats", getTransferStat);
router.get("/live", getTransferLive);
router.get("/:txHash", getTransferByTxHash);
router.get("/address/:address", getTransferByAddress);

export default router;
