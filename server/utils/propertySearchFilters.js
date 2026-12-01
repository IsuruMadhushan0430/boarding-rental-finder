const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildPropertySearchFilter = (filters = {}) => {
  const query = {
    status: "Approved",
    isAvailable: true,
    $and: [
      {
        $or: [
          { expiresAt: null },
          { expiresAt: { $gt: new Date() } },
        ],
      },
    ],
  };

  if (filters.search) {
    const search = { $regex: escapeRegex(filters.search), $options: "i" };
    query.$or = [
      { title: search },
      { description: search },
      { "location.address": search },
    ];
  }

  if (filters.city) {
    query["location.city"] = {
      $regex: escapeRegex(filters.city),
      $options: "i",
    };
  }

  if (filters.district) {
    query["location.district"] = {
      $regex: escapeRegex(filters.district),
      $options: "i",
    };
  }

  if (filters.minPrice !== undefined && filters.minPrice !== "") {
    query.price = { ...query.price, $gte: Number(filters.minPrice) };
  }

  if (filters.maxPrice !== undefined && filters.maxPrice !== "") {
    query.price = { ...query.price, $lte: Number(filters.maxPrice) };
  }

  if (filters.roomType) query.roomType = filters.roomType;
  if (filters.propertyType) query.propertyType = filters.propertyType;
  if (filters.facilities?.length) {
    query.facilities = { $all: filters.facilities };
  }
  if (filters.genderPreference) {
    query.genderPreference = { $in: [filters.genderPreference, "Any"] };
  }
  if (filters.minAvailableRooms !== undefined) {
    query.availableRooms = { $gte: filters.minAvailableRooms };
  }
  if (filters.verifiedLandlordIds) {
    query.landlord = { $in: filters.verifiedLandlordIds };
  }
  if (filters.recentDays) {
    query.$and.push({
      createdAt: { $gte: new Date(Date.now() - filters.recentDays * 24 * 60 * 60 * 1000) },
    });
  }

  return query;
};

module.exports = { buildPropertySearchFilter, escapeRegex };
