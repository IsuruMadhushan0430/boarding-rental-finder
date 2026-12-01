const STORAGE_KEY = "boardingHubComparison";
export const MAX_COMPARISON_PROPERTIES = 4;

export const getComparisonIds = () =>
  (sessionStorage.getItem(STORAGE_KEY) || "")
    .split(",")
    .filter(Boolean)
    .slice(0, MAX_COMPARISON_PROPERTIES);

export const setComparisonIds = (ids) => {
  sessionStorage.setItem(
    STORAGE_KEY,
    ids.slice(0, MAX_COMPARISON_PROPERTIES).join(",")
  );
};
