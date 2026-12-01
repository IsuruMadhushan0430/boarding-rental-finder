const normalizePropertyLocation = (location) => {
  if (!location || typeof location !== "object" || Array.isArray(location)) {
    return location;
  }

  const coordinates = location.coordinates;
  if (!coordinates || typeof coordinates !== "object") {
    const normalized = { ...location };
    delete normalized.point;
    return normalized;
  }
  const { lat, lng } = coordinates;
  const hasLatitude = lat !== undefined && lat !== null && lat !== "";
  const hasLongitude = lng !== undefined && lng !== null && lng !== "";

  if (!hasLatitude && !hasLongitude) {
    const normalized = { ...location };
    delete normalized.point;
    return normalized;
  }
  if (!hasLatitude || !hasLongitude) {
    throw Object.assign(new Error("Both latitude and longitude are required."), {
      name: "CoordinateInputError",
    });
  }

  const isCoordinateInput = (value) =>
    typeof value === "number" ||
    (typeof value === "string" && value.trim() !== "");
  if (!isCoordinateInput(lat) || !isCoordinateInput(lng)) {
    throw Object.assign(new Error("Property coordinates are invalid."), {
      name: "CoordinateInputError",
    });
  }
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw Object.assign(new Error("Property coordinates are invalid."), {
      name: "CoordinateInputError",
    });
  }

  return {
    ...location,
    coordinates: { ...coordinates, lat: latitude, lng: longitude },
    point: { type: "Point", coordinates: [longitude, latitude] },
  };
};

module.exports = { normalizePropertyLocation };
