const getPositiveInteger = (value, fallback, name, maximum) => {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(`${name} must be a whole number between 1 and ${maximum}.`);
  }
  return parsed;
};

const getPropertyLifecycleConfig = () => ({
  listingDurationDays: getPositiveInteger(
    process.env.PROPERTY_LISTING_DURATION_DAYS,
    90,
    "PROPERTY_LISTING_DURATION_DAYS",
    3650
  ),
  expiryWarningDays: getPositiveInteger(
    process.env.PROPERTY_EXPIRY_WARNING_DAYS,
    7,
    "PROPERTY_EXPIRY_WARNING_DAYS",
    365
  ),
});

const getListingExpiry = (from = new Date()) => {
  const { listingDurationDays } = getPropertyLifecycleConfig();
  return new Date(from.getTime() + listingDurationDays * 24 * 60 * 60 * 1000);
};

module.exports = { getPropertyLifecycleConfig, getListingExpiry };
