import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Network, Server, Globe } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

// Leaflet icon fix
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function MapView() {
  const location = useLocation();

  // Mock data for site endpoints and circuits
  const sites = [
    { id: 1, name: 'NYC Datacenter', lat: 40.7128, lng: -74.0060 },
    { id: 2, name: 'London Office', lat: 51.5074, lng: -0.1278 },
    { id: 3, name: 'Tokyo Hub', lat: 35.6762, lng: 139.6503 }
  ];

  const circuits = [
    { id: 'C-1001', from: 1, to: 2, type: 'MPLS', color: 'blue' },
    { id: 'C-2099', from: 2, to: 3, type: 'Internet', color: 'green' }
  ];

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white text-gray-900 flex flex-col border-r border-gray-200 shadow-sm">
        <div className="p-6 flex items-center gap-3">
          <Network className="text-blue-600" size={28} />
          <h1 className="text-xl font-bold tracking-wide text-gray-800">NetCircuits</h1>
        </div>
        <nav className="flex-1 px-4 mt-6 space-y-2">
          <Link to="/" className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${location.pathname === '/' ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 font-medium'}`}>
            <Server size={20} />
            <span>Inventory</span>
          </Link>
          <Link to="/map" className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${location.pathname === '/map' ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 font-medium'}`}>
            <Globe size={20} />
            <span>Map View</span>
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10 shadow-sm">
          <h2 className="text-2xl font-semibold text-gray-800">Global Network Map</h2>
        </header>

        <div className="flex-1 z-0 relative">
          <MapContainer center={[30, 0]} zoom={2} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {/* Draw Sites */}
            {sites.map(site => (
              <Marker key={site.id} position={[site.lat, site.lng]}>
                <Popup>{site.name}</Popup>
              </Marker>
            ))}

            {/* Draw Circuits */}
            {circuits.map(c => {
              const fromSite = sites.find(s => s.id === c.from);
              const toSite = sites.find(s => s.id === c.to);
              if (fromSite && toSite) {
                return (
                  <Polyline 
                    key={c.id}
                    positions={[[fromSite.lat, fromSite.lng], [toSite.lat, toSite.lng]]}
                    color={c.color}
                    weight={3}
                  >
                    <Popup>{c.id} ({c.type})</Popup>
                  </Polyline>
                );
              }
              return null;
            })}
          </MapContainer>
        </div>
      </main>
    </div>
  );
}
