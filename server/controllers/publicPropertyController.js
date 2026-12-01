
const Property = require("../models/Property");
const { buildPropertySearchFilter } = require("../utils/propertySearchFilters");

// GET /api/public/properties
const getPublicProperties = async (req, res) => {
  try {
    const {
      search,
      city,
      district,
      minPrice,
      maxPrice,
      roomType,
      propertyType,
      facilities,
      page = 1,
      limit = 9,
    } = req.query;

    const selectedFacilities = (Array.isArray(facilities)
      ? facilities
      : typeof facilities === "string"
        ? facilities.split(",")
        : []
    ).flatMap((item) => String(item).split(","))
      .map((item) => item.trim())
      .filter(Boolean);

    if (minPrice !== undefined || maxPrice !== undefined) {
      const minimum = minPrice === undefined ? undefined : Number(minPrice);
      const maximum = maxPrice === undefined ? undefined : Number(maxPrice);
      if ([minimum, maximum].some((value) =>
        value !== undefined && (!Number.isFinite(value) || value < 0)
      )) {
        return res.status(400).json({
          message: "Invalid price filter.",
        });
      }

      if (minimum !== undefined && maximum !== undefined && minimum > maximum) {
        return res.status(400).json({
          message: "Minimum price cannot exceed maximum price.",
        });
      }
    }

    const filter = buildPropertySearchFilter({
      search,
      city,
      district,
      minPrice,
      maxPrice,
      roomType,
      propertyType,
      facilities: selectedFacilities,
    });

    const currentPage = Math.max(1, Number(page));
    const pageLimit = Math.min(30, Math.max(1, Number(limit)));

    if (
      !Number.isInteger(currentPage) ||
      !Number.isInteger(pageLimit)
    ) {
      return res.status(400).json({
        message: "Invalid pagination values.",
      });
    }

    const skip = (currentPage - 1) * pageLimit;

    const [properties, totalProperties] = await Promise.all([
      Property.find(filter)
        .select("-__v")
        .populate("images", "_id filename contentType size")
        .populate("landlord", "name landlordVerificationStatus")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit),

      Property.countDocuments(filter),
    ]);

    res.status(200).json({
      properties,
      pagination: {
        totalProperties,
        currentPage,
        totalPages: Math.ceil(totalProperties / pageLimit),
        pageLimit,
      },
    });
  } catch (error) {
    console.error("Public property search error:", error);

    res.status(500).json({
      message: "Unable to retrieve properties.",
    });
  }
};

module.exports = {
  getPublicProperties,
};
