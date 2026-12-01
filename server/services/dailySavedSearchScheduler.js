const cron = require("node-cron");
const { processDailyDigests } = require("./savedSearchMatcher");

let scheduledTask = null;

const startDailySavedSearchScheduler = () => {
  if (scheduledTask) return scheduledTask;

  scheduledTask = cron.schedule(
    "0 9 * * *",
    () => {
      processDailyDigests().catch((error) => {
        console.error("Scheduled saved-search digest failed:", error);
      });
    },
    { timezone: "Asia/Colombo" }
  );
  return scheduledTask;
};

module.exports = { startDailySavedSearchScheduler };
