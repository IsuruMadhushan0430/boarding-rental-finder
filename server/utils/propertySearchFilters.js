const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildPropertySearchFilter = (filters = {}) => {
  const query = {
    status: "Approved",
    isAvailable: true,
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

  return query;
};

module.exports = { buildPropertySearchFilter, escapeRegex };
