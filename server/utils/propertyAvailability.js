const buildAvailablePropertyFilter = (filter = {}, now = new Date()) => ({
  ...filter,
  status: "Approved",
  isAvailable: true,
  $and: [
    ...(filter.$and || []),
    {
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: now } },
      ],
    },
  ],
});

module.exports = { buildAvailablePropertyFilter };
