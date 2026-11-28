import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { DEFAULT_MAP_CENTER, PRIORITY_META } from '../constants/civic.js';
import { PriorityBadge, StatusBadge } from './Badges.jsx';
import { formatDate } from '../utils/formatters.js';

function MapCenterUpdater({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && typeof center.lat === 'number' && typeof center.lng === 'number') {
      map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true });
    }
  }, [center, zoom, map]);
  return null;
}

function MapClickHandler({ onSelectLocation }) {
  useMapEvents({
    click(e) {
      if (onSelectLocation) {
        onSelectLocation({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    },
  });
  return null;
}

export default function ComplaintMap({
  complaints = [],
  selectedLocation = null,
  onSelectLocation = null,
  selectable = false,
  showDensity = false,
  heightClass = 'h-80',
  detailBasePath = '/admin/complaints',
  zoom = 13,
}) {
  const geoComplaints = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.latitude != null &&
          c.longitude != null &&
          !Number.isNaN(Number(c.latitude)) &&
          !Number.isNaN(Number(c.longitude))
      ),
    [complaints]
  );

  const center = useMemo(() => {
    if (selectedLocation?.lat != null && selectedLocation?.lng != null) {
      return { lat: Number(selectedLocation.lat), lng: Number(selectedLocation.lng) };
    }
    if (geoComplaints.length > 0) {
      return {
        lat: Number(geoComplaints[0].latitude),
        lng: Number(geoComplaints[0].longitude),
      };
    }
    return DEFAULT_MAP_CENTER;
  }, [selectedLocation, geoComplaints]);

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-inner ${heightClass}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        className="h-full w-full"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapCenterUpdater center={center} zoom={zoom} />
        {selectable && <MapClickHandler onSelectLocation={onSelectLocation} />}

        {selectedLocation?.lat != null && selectedLocation?.lng != null && (
          <CircleMarker
            center={[Number(selectedLocation.lat), Number(selectedLocation.lng)]}
            radius={11}
            pathOptions={{
              color: '#0f2544',
              fillColor: '#0d9488',
              fillOpacity: 0.9,
              weight: 3,
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-semibold text-navy-950">Selected Incident Location</p>
                <p className="font-mono text-slate-600">
                  {Number(selectedLocation.lat).toFixed(5)}, {Number(selectedLocation.lng).toFixed(5)}
                </p>
              </div>
            </Popup>
          </CircleMarker>
        )}

        {showDensity &&
          geoComplaints.map((c) => (
            <CircleMarker
              key={`heat-${c.id}`}
              center={[Number(c.latitude), Number(c.longitude)]}
              radius={c.priority === 'CRITICAL' ? 30 : c.priority === 'HIGH' ? 22 : 16}
              pathOptions={{
                stroke: false,
                fillColor: (PRIORITY_META[c.priority] || PRIORITY_META.MEDIUM).markerColor,
                fillOpacity: 0.18,
              }}
            />
          ))}

        {geoComplaints.map((c) => {
          const color = (PRIORITY_META[c.priority] || PRIORITY_META.MEDIUM).markerColor;
          return (
            <CircleMarker
              key={c.id}
              center={[Number(c.latitude), Number(c.longitude)]}
              radius={c.priority === 'CRITICAL' ? 10 : 8}
              pathOptions={{
                color: '#ffffff',
                weight: 2.5,
                fillColor: color,
                fillOpacity: 0.94,
              }}
            >
              <Popup minWidth={240}>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-navy-900">{c.tracking_id}</span>
                    <PriorityBadge priority={c.priority} />
                  </div>
                  <p className="font-semibold leading-snug text-slate-900">{c.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={c.status} />
                    <span className="text-slate-500">{c.category}</span>
                  </div>
                  {c.location_address && (
                    <p className="text-slate-600">{c.location_address}</p>
                  )}
                  <p className="text-[11px] text-slate-400">Reported {formatDate(c.created_at)}</p>
                  {detailBasePath && (
                    <Link
                      to={`${detailBasePath}/${c.id}`}
                      className="inline-flex items-center font-semibold text-civic-700 hover:underline"
                    >
                      Open Complaint Details &rarr;
                    </Link>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
