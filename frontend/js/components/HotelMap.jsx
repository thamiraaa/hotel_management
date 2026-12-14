import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import "leaflet/dist/leaflet.css";

const icon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

export default function HotelMap({ hotel }) {
  const center = [hotel.lat, hotel.lng];
  return (
    <div className="hotel-map-frame">
      <MapContainer center={center} zoom={13} scrollWheelZoom={false} aria-label={`Map showing ${hotel.name} and nearby places`}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={center} icon={icon}><Popup>{hotel.name}<br />{hotel.address}</Popup></Marker>
        {(hotel.nearby || []).map((place) => (
          <Marker key={place.name} position={[place.lat, place.lng]} icon={icon}>
            <Popup>{place.name} · {place.distanceKm} km</Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
