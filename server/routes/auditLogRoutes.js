const express = require("express");
const { getAuditLogs } = require("../controllers/auditLogController");
const { protect } = require("../middlewares/authMiddleware");
const { authorize } = require("../middlewares/roleMiddleware");

const router = express.Router();

router.get("/", protect, authorize("admin"), getAuditLogs);

module.exports = router;
