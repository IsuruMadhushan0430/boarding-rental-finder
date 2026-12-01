import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const getPosition = (property) => {
  const coordinates = property.location?.coordinates;
  if (coordinates?.lat == null || coordinates?.lng == null ||
      (typeof coordinates.lat === "string" && !coordinates.lat.trim()) ||
      (typeof coordinates.lng === "string" && !coordinates.lng.trim())) return null;
  const latitude = Number(coordinates.lat);
  const longitude = Number(coordinates.lng);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) return null;
  return [latitude, longitude];
};

const SelectMapCenter = ({ onSelect }) => {
  useMapEvents({
    click(event) {
      onSelect?.({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
};

const UpdateMapCenter = ({ center }) => {
  const map = useMap();
  const latitude = center ? center[0] : null;
  const longitude = center ? center[1] : null;
  useEffect(() => {
    if (latitude !== null && longitude !== null) {
      map.setView([latitude, longitude], map.getZoom());
    }
  }, [latitude, longitude, map]);
  return null;
};

const PropertyMap = ({
  properties,
  selectedCenter,
  onSelectCenter,
  radiusKm = 10,
}) => {
  const firstPosition = properties.map(getPosition).find(Boolean);
  const initialCenter = selectedCenter
    ? [selectedCenter.lat, selectedCenter.lng]
    : firstPosition;

  if (!initialCenter) {
    return (
      <div className="grid min-h-72 place-items-center rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
        <p>
          No listings in this result have map coordinates yet. Choose a map center
          from a listing with a location, or return to list view.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <MapContainer
        center={initialCenter}
        zoom={12}
        scrollWheelZoom
        className="h-[65vh] min-h-96 w-full"
      >
        <UpdateMapCenter center={selectedCenter ? [selectedCenter.lat, selectedCenter.lng] : null} />
        <SelectMapCenter onSelect={onSelectCenter} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {selectedCenter && (
          <Circle
            center={[selectedCenter.lat, selectedCenter.lng]}
            radius={radiusKm * 1000}
            pathOptions={{ color: "#FF7900", fillColor: "#FF7900", fillOpacity: 0.1 }}
          />
        )}
        {properties.map((property) => {
          const position = getPosition(property);
          if (!position) return null;
          const image = property.images?.[0];
          const imageId = typeof image === "object" ? image?._id : image;
          const imageUrl = imageId
            ? `${import.meta.env.VITE_API_URL}/api/images/${imageId}`
            : null;
          return (
            <Marker key={property._id} position={position}>
              <Popup>
                <div className="w-52">
                  {imageUrl && (
                    <img src={imageUrl} alt="" className="mb-2 h-24 w-full rounded object-cover" />
                  )}
                  <p className="font-semibold">{property.title}</p>
                  <p>LKR {Number(property.price).toLocaleString("en-LK")} / month</p>
                  <p>{property.location?.city}, {property.location?.district}</p>
                  {property.distanceKm !== undefined && (
                    <p>{property.distanceKm} km away</p>
                  )}
                  <Link className="mt-2 inline-block font-semibold text-blue-700" to={`/properties/${property._id}`}>
                    View details
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default PropertyMap;
