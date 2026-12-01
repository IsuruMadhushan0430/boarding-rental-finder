
import { Link } from "react-router-dom";
import SavePropertyButton from "./SavePropertyButton";

const PropertyCard = ({
  property,
  initialSaved,
  onSavedChange,
  showCompare = false,
  isCompared = false,
  onToggleCompare,
  analyticsSource = "search",
}) => {
  const image = property.images?.[0];

  const imageUrl = image
    ? `${import.meta.env.VITE_API_URL}/api/images/${
        typeof image === "object" ? image._id : image
      }`
    : null;

  return (
    <div className="overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-lg">

      <div className="relative h-52 bg-gray-100">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={property.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="h-full flex items-center justify-center text-gray-400">
            No Image Available
          </div>
        )}
        <SavePropertyButton
          propertyId={property._id}
          initialSaved={initialSaved}
          onSavedChange={onSavedChange}
        />
        {property.landlord?.landlordVerificationStatus === "verified" && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white shadow">
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path
                fillRule="evenodd"
                d="M10 1.75 12.35 3l2.65.38.88 2.53 1.9 1.9-.83 2.54.26 2.66-2.27 1.42L13.5 16.8l-2.63-.48L8.25 17.5l-2.1-1.66-2.62-.63-.36-2.65L1.5 10.3l1.07-2.44-.48-2.63 2.36-1.26L6 1.75l2.63.5L10 1.75Zm3.12 6.05a.75.75 0 0 0-1.1-1.02l-2.9 3.13-1.2-1.19a.75.75 0 1 0-1.06 1.06l1.75 1.75a.75.75 0 0 0 1.09-.02l3.42-3.71Z"
                clipRule="evenodd"
              />
            </svg>
            Verified landlord
          </span>
        )}
      </div>

      {/* Property Details */}
      <div className="p-5">

        <div className="flex justify-between items-start gap-2">
          <h3 className="font-semibold text-lg text-gray-800">
            {property.title}
          </h3>

          <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
            Available
          </span>
        </div>

        <p className="text-sm text-gray-500 mt-2">
          {property.location?.city},{" "}
          {property.location?.district}
        </p>
        {property.distanceKm !== undefined && (
          <p className="mt-1 text-xs font-medium text-orange-700">
            {property.distanceKm} km from selected area
          </p>
        )}

        <p className="text-xl font-bold text-blue-600 mt-3">
          Rs. {Number(property.price).toLocaleString("en-LK")}
          <span className="text-sm text-gray-500 font-normal">
            {" "}/ month
          </span>
        </p>

        <div className="flex flex-wrap gap-2 mt-4">
          <span className="bg-gray-100 px-3 py-1 rounded-full text-xs">
            {property.roomType}
          </span>

          <span className="bg-gray-100 px-3 py-1 rounded-full text-xs">
            {property.propertyType}
          </span>
        </div>
        {property.matchReasons?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Why this property matches">
            {property.matchReasons.slice(0, 3).map((reason) => (
              <span key={reason} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-800">
                {reason}
              </span>
            ))}
          </div>
        )}
        {property.recommendationReasons?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Recommendation reasons">
            {property.recommendationReasons.slice(0, 2).map((reason) => (
              <span key={reason} className="rounded-full bg-orange-50 px-2.5 py-1 text-xs text-orange-800">
                {reason}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4">
          <p className="text-sm font-medium text-gray-700">
            Facilities
          </p>

          <div className="flex flex-wrap gap-2 mt-2">
            {property.facilities?.slice(0, 4).map((facility) => (
              <span
                key={facility}
                className="text-xs text-gray-600"
              >
                • {facility}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Link
            to={`/properties/${property._id}`}
            state={{ analyticsSource }}
            className="rounded-lg bg-blue-700 py-2.5 text-center font-medium text-white transition hover:bg-blue-800"
          >
            View Details
          </Link>
          {showCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare?.(property._id)}
              aria-pressed={isCompared}
              className={`rounded-lg border px-3 py-2.5 font-medium transition ${
                isCompared
                  ? "border-orange-300 bg-orange-50 text-orange-700"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isCompared ? "Selected to compare" : "Compare"}
            </button>
          )}
        </div>

      </div>
    </div>
  );
};

export default PropertyCard;
