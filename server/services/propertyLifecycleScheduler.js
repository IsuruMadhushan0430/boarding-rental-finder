const cron = require("node-cron");
const Property = require("../models/Property");
const { createNotification } = require("./notificationService");
const { recordAuditEvent } = require("./auditLogService");
const { getPropertyLifecycleConfig } = require("./propertyLifecycleService");
const { MAX_PROPERTY_STATUS_HISTORY } = require("../utils/propertyStatusHistory");

let scheduledTask = null;
let running = false;

const sendLifecycleNotification = async ({
  property,
  type,
  title,
  message,
  key,
}) =>
  createNotification({
    recipient: property.landlord,
    type,
    title,
    message: message.slice(0, 500),
    relatedProperty: property._id,
    deduplicationKey: key,
    targetUrl: "/landlord/dashboard",
  });

const processPropertyLifecycle = async (now = new Date()) => {
  const { expiryWarningDays, listingDurationDays } = getPropertyLifecycleConfig();
  const legacyProperties = Property.find({
    status: "Approved",
    expiresAt: null,
  }).select("_id publishedAt reviewedAt createdAt").cursor({ batchSize: 100 });
  for await (const property of legacyProperties) {
    const publishedAt = property.publishedAt || property.reviewedAt || property.createdAt;
    const expiresAt = new Date(
      publishedAt.getTime() + listingDurationDays * 24 * 60 * 60 * 1000
    );
    await Property.updateOne(
      { _id: property._id, status: "Approved", expiresAt: null },
      { $set: { publishedAt, expiresAt } }
    );
  }

  const warningEnd = new Date(
    now.getTime() + expiryWarningDays * 24 * 60 * 60 * 1000
  );
  const warningProperties = Property.find({
    status: "Approved",
    expiresAt: { $gt: now, $lte: warningEnd },
  }).select("_id landlord title expiresAt").cursor({ batchSize: 100 });

  let warned = 0;
  for await (const property of warningProperties) {
    try {
      await sendLifecycleNotification({
        property,
        type: "PROPERTY_EXPIRING_SOON",
        title: "Your listing is expiring soon",
        message: `${property.title} expires on ${property.expiresAt.toLocaleDateString("en-LK", { timeZone: "Asia/Colombo" })}. Renew it from your landlord dashboard to keep it listed.`,
        key: `property-expiry-warning:${property._id}:${property.expiresAt.getTime()}`,
      });
      warned += 1;
    } catch (error) {
      console.error("Property expiry warning notification error:", error);
    }
  }

  const dueProperties = Property.find({
    status: { $in: ["Approved", "Rented"] },
    expiresAt: { $lte: now },
  }).select("_id landlord title expiresAt status").cursor({ batchSize: 100 });
  let expired = 0;

  for await (const property of dueProperties) {
    const expiredProperty = await Property.findOneAndUpdate(
      {
        _id: property._id,
        status: { $in: ["Approved", "Rented"] },
        expiresAt: { $lte: now },
      },
      {
        $set: { status: "Expired", isAvailable: false, expiredAt: now },
        $push: {
          statusHistory: {
            $each: [
              {
                status: "Expired",
                note: "Listing expired automatically.",
                at: now,
              },
            ],
            $slice: -MAX_PROPERTY_STATUS_HISTORY,
          },
        },
      },
      { new: false }
    );
    if (!expiredProperty) continue;
    expired += 1;
    await recordAuditEvent({
      action: "PROPERTY_EXPIRED",
      entityType: "Property",
      entityId: property._id,
      description: "Listing expired automatically.",
      metadata: { status: "Expired", previousStatus: expiredProperty.status },
    });
    try {
      await sendLifecycleNotification({
        property,
        type: "PROPERTY_EXPIRED",
        title: "Your property listing has expired",
        message: `${property.title} is no longer visible to seekers. Renew it from your landlord dashboard if it is still available.`,
        key: `property-expired:${property._id}:${property.expiresAt?.getTime() || "legacy"}`,
      });
    } catch (error) {
      console.error("Property expiry notification error:", error);
    }
  }

  const recentlyExpired = Property.find({
    status: "Expired",
    expiredAt: { $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) },
    updatedAt: { $lt: new Date(now.getTime() - 60 * 1000) },
  }).select("_id landlord title expiresAt").cursor({ batchSize: 100 });
  for await (const property of recentlyExpired) {
    try {
      await sendLifecycleNotification({
        property,
        type: "PROPERTY_EXPIRED",
        title: "Your property listing has expired",
        message: `${property.title} is no longer visible to seekers. Renew it from your landlord dashboard if it is still available.`,
        key: `property-expired:${property._id}:${property.expiresAt?.getTime() || "legacy"}`,
      });
    } catch (error) {
      console.error("Property expiry notification retry error:", error);
    }
  }

  return {
    warned,
    expired,
  };
};

const startPropertyLifecycleScheduler = () => {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule(
    "15 8 * * *",
    async () => {
      if (running) return;
      running = true;
      try {
        await processPropertyLifecycle();
      } catch (error) {
        console.error("Property lifecycle scheduler error:", error);
      } finally {
        running = false;
      }
    },
    { timezone: "Asia/Colombo" }
  );
  return scheduledTask;
};

module.exports = {
  processPropertyLifecycle,
  startPropertyLifecycleScheduler,
};
