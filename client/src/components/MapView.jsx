import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Network, Server, Globe, Shield, RefreshCw, Layers, X, ClipboardList, Receipt } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';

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

const API_URL = 'http://localhost:8000/api/inventory';

// MultiSelect Dropdown component
function MultiSelectDropdown({ label, options, selected, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = (opt) => {
    if (selected.includes(opt)) {
      onChange(selected.filter(v => v !== opt));
    } else {
      onChange([...selected, opt]);
    }
  };

  return (
    <div className="relative font-sans text-sm text-gray-700" ref={dropdownRef}>
      <button 
        type="button"
        onClick={() => setIsOpen(!isOpen)} 
        className="w-full bg-white/90 border border-gray-300 rounded-lg px-3 py-2 text-left flex items-center justify-between gap-2 shadow-xs hover:bg-gray-50 transition-all focus:ring-2 focus:ring-blue-500/20"
      >
        <span className="truncate max-w-[110px] font-semibold text-gray-700">
          {selected.length > 0 ? `${label} (${selected.length})` : `All ${label}`}
        </span>
        <span className="text-gray-400 text-[10px] font-bold">▼</span>
      </button>

      {isOpen && (
        <div className="absolute top-full mt-1.5 w-56 bg-white border border-gray-200 rounded-xl shadow-xl z-50 p-2 max-h-48 overflow-y-auto space-y-0.5 animate-fade-in">
          {options.map((opt, i) => {
            const isChecked = selected.includes(opt);
            return (
              <label key={i} className="flex items-center gap-2.5 py-1.5 px-2 hover:bg-gray-50 rounded-lg cursor-pointer select-none text-xs font-semibold text-gray-700">
                <input 
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => handleToggle(opt)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span className="truncate" title={opt}>{opt}</span>
              </label>
            );
          })}
          {options.length === 0 && (
            <div className="text-center py-4 text-xs text-gray-400 italic">No values.</div>
          )}
        </div>
      )}
    </div>
  );
}

const getVendorColor = (vendorName) => {
  if (!vendorName) return '#9CA3AF'; // Neutral Gray
  const name = vendorName.trim().toLowerCase();
  if (name === 'at&t') return '#00A6CA'; // AT&T Cyan-Blue
  if (name === 'verizon') return '#CD104D'; // Verizon Red
  if (name === 'bt') return '#6400AA'; // BT Purple
  
  // Deterministic fallback colors
  const presetColors = ['#10B981', '#F59E0B', '#3B82F6', '#EC4899', '#8B5CF6', '#14B8A6', '#EF4444'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return presetColors[Math.abs(hash) % presetColors.length];
};

const getCircuitLineStyle = (type) => {
  switch (type) {
    case 'MPLS':
      return { dashArray: null, weight: 5 };
    case 'Internet':
      return { dashArray: '3, 8', weight: 4.5 };
    case 'SDWAN':
      return { dashArray: '12, 10', weight: 4.5 };
    case 'Point-to-Point':
      return { dashArray: '15, 6, 3, 6', weight: 4.5 };
    default:
      return { dashArray: '1, 5', weight: 3.5 }; // Other/Default
  }
};

const getLineOpacity = (status) => {
  if (status === 'Ceased') return 0.3;
  if (status === 'Under Construction') return 0.6;
  return 0.9;
};

const getAngle = (lat1, lng1, lat2, lng2) => {
  const dLat = lat2 - lat1;
  const dLng = lng2 - lng1;
  const theta = Math.atan2(dLat, dLng);
  return (theta * 180) / Math.PI;
};

export default function MapView() {
  const routerLocation = useLocation();

  // Data states
  const [circuits, setCircuits] = useState([]);
  const [sites, setSites] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter selections
  const [selectedRegions, setSelectedRegions] = useState([]);
  const [selectedCities, setSelectedCities] = useState([]);
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [selectedAEnds, setSelectedAEnds] = useState([]);
  const [selectedBEnds, setSelectedBEnds] = useState([]);
  const [selectedCircuitIds, setSelectedCircuitIds] = useState([]); // Custom Diagram Selection

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [circuitRes, siteRes, vendorRes] = await Promise.all([
        axios.get(`${API_URL}/circuits/`),
        axios.get(`${API_URL}/sites/`),
        axios.get(`${API_URL}/vendors/`)
      ]);
      setCircuits(circuitRes.data);
      setSites(siteRes.data);
      setVendors(vendorRes.data);
    } catch (error) {
      console.error("Error fetching map details:", error);
    }
    setLoading(false);
  };

  // Compile active (non-ceased) circuits and sites for options list
  const activeCircuits = circuits.filter(c => c.status !== 'Ceased');

  const activeSiteIds = new Set();
  activeCircuits.forEach(c => {
    if (c.endpoint_a) activeSiteIds.add(c.endpoint_a);
    if (c.endpoint_b) activeSiteIds.add(c.endpoint_b);
  });
  const activeSites = sites.filter(s => activeSiteIds.has(s.id));

  const uniqueRegions = Array.from(new Set(
    activeSites.map(s => s.location_details?.region).filter(Boolean)
  )).sort();

  const uniqueCities = Array.from(new Set(
    activeSites.map(s => s.location_details?.city).filter(Boolean)
  )).sort();

  const uniqueTypes = Array.from(new Set(
    activeCircuits.map(c => c.type).filter(Boolean)
  )).sort();

  const uniqueAEnds = Array.from(new Set(
    activeCircuits.map(c => c.endpoint_a_details?.name).filter(Boolean)
  )).sort();

  const uniqueBEnds = Array.from(new Set(
    activeCircuits.map(c => c.endpoint_b_details?.name).filter(Boolean)
  )).sort();

  const uniqueCircuitIds = Array.from(new Set(
    activeCircuits.map(c => c.circuit_id).filter(Boolean)
  )).sort();

  // Apply filters on active circuits
  const filteredCircuits = activeCircuits.filter(c => {
    // Custom diagram mode: if specific circuit IDs are checked, show ONLY those
    if (selectedCircuitIds.length > 0) {
      return selectedCircuitIds.includes(c.circuit_id);
    }

    // Default filters
    if (selectedRegions.length > 0) {
      const rA = c.endpoint_a_details?.location_details?.region;
      const rB = c.endpoint_b_details?.location_details?.region;
      if (!selectedRegions.includes(rA) && !selectedRegions.includes(rB)) return false;
    }

    if (selectedCities.length > 0) {
      const cA = c.endpoint_a_details?.location_details?.city;
      const cB = c.endpoint_b_details?.location_details?.city;
      if (!selectedCities.includes(cA) && !selectedCities.includes(cB)) return false;
    }

    if (selectedTypes.length > 0) {
      if (!selectedTypes.includes(c.type)) return false;
    }

    if (selectedAEnds.length > 0) {
      if (!selectedAEnds.includes(c.endpoint_a_details?.name)) return false;
    }

    if (selectedBEnds.length > 0) {
      if (!selectedBEnds.includes(c.endpoint_b_details?.name)) return false;
    }

    return true;
  });

  // Dynamically compile visible site IDs based on filtered circuits
  const visibleSiteIds = new Set();
  filteredCircuits.forEach(c => {
    if (c.endpoint_a) visibleSiteIds.add(c.endpoint_a);
    if (c.endpoint_b) visibleSiteIds.add(c.endpoint_b);
  });

  const isValidCoord = (lat, lng) => {
    if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
    const fLat = parseFloat(lat);
    const fLng = parseFloat(lng);
    return !isNaN(fLat) && !isNaN(fLng);
  };

  const visibleSites = sites.filter(s => 
    visibleSiteIds.has(s.id) && isValidCoord(s.latitude, s.longitude)
  );

  const resetAllFilters = () => {
    setSelectedRegions([]);
    setSelectedCities([]);
    setSelectedTypes([]);
    setSelectedAEnds([]);
    setSelectedBEnds([]);
    setSelectedCircuitIds([]);
  };

  const isFilterActive = selectedRegions.length > 0 || selectedCities.length > 0 || selectedTypes.length > 0 || selectedAEnds.length > 0 || selectedBEnds.length > 0 || selectedCircuitIds.length > 0;

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white text-gray-900 flex flex-col border-r border-gray-200 shadow-sm z-20">
        <div className="p-6 flex items-center gap-3">
          <Network className="text-blue-600" size={28} />
          <h1 className="text-xl font-bold tracking-wide text-gray-800">NetCircuits</h1>
        </div>
        <nav className="flex-1 px-4 mt-6 space-y-2">
          <Link to="/" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium">
            <Server size={20} />
            <span>Inventory</span>
          </Link>
          <Link to="/map" className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg font-semibold">
            <Globe size={20} />
            <span>Map View</span>
          </Link>
          <Link to="/orders" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium">
            <ClipboardList size={20} />
            <span>Order Track</span>
          </Link>
          <Link to="/invoices" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium">
            <Receipt size={20} />
            <span>Invoices</span>
          </Link>
          <Link to="/admin" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium">
            <Shield size={20} />
            <span>Admin Portal</span>
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10 shadow-xs">
          <h2 className="text-2xl font-semibold text-gray-800">Global Network Map</h2>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
              Showing {filteredCircuits.length} / {circuits.length} Circuits Plotted
            </span>
            <button onClick={fetchData} className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors" title="Refresh Map Data">
              <RefreshCw size={15} />
            </button>
          </div>
        </header>

        {/* Floating Filter Controls Layer */}
        <div className="absolute top-20 left-8 right-8 z-30 bg-white/90 backdrop-blur-md p-4 rounded-2xl border border-gray-200/60 shadow-xl flex flex-wrap items-center gap-3 justify-between">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-500 uppercase tracking-wider">
              <Layers size={14} className="text-blue-600" />
              <span>Diagram Filters</span>
            </div>
            
            <div className="h-6 w-px bg-gray-300 mx-1"></div>

            {/* Custom Diagram Circuit ID Multiselect */}
            <MultiSelectDropdown 
              label="Custom Circuits"
              options={uniqueCircuitIds}
              selected={selectedCircuitIds}
              onChange={setSelectedCircuitIds}
            />

            <span className="text-gray-300 text-xs font-bold">|</span>

            {/* Region Filter */}
            <MultiSelectDropdown 
              label="Regions"
              options={uniqueRegions}
              selected={selectedRegions}
              onChange={setSelectedRegions}
            />

            {/* City Filter */}
            <MultiSelectDropdown 
              label="Cities"
              options={uniqueCities}
              selected={selectedCities}
              onChange={setSelectedCities}
            />

            {/* Type Filter */}
            <MultiSelectDropdown 
              label="Types"
              options={uniqueTypes}
              selected={selectedTypes}
              onChange={setSelectedTypes}
            />

            {/* A-End Filter */}
            <MultiSelectDropdown 
              label="A-Ends"
              options={uniqueAEnds}
              selected={selectedAEnds}
              onChange={setSelectedAEnds}
            />

            {/* B-End Filter */}
            <MultiSelectDropdown 
              label="B-Ends"
              options={uniqueBEnds}
              selected={selectedBEnds}
              onChange={setSelectedBEnds}
            />
          </div>

          {isFilterActive && (
            <button onClick={resetAllFilters} className="bg-red-50 text-red-700 border border-red-200 font-bold text-xs px-3 py-2 rounded-lg hover:bg-red-100 transition-all flex items-center gap-1">
              <X size={14} /> Clear Map
            </button>
          )}
        </div>

        {/* Leaflet Map Container */}
        <div className="flex-1 z-0 relative">
          <MapContainer center={[25, 10]} zoom={2.5} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {/* Draw Visited / Plotted Sites */}
            {visibleSites.map(site => (
              <Marker key={site.id} position={[parseFloat(site.latitude), parseFloat(site.longitude)]}>
                <Popup>
                  <div className="font-sans p-1 text-sm">
                    <h4 className="font-bold text-blue-900 text-base">{site.name || 'Site Endpoint'}</h4>
                    <p className="text-gray-700 font-semibold mt-1">
                      {site.location_details?.city}, {site.location_details?.country} ({site.location_details?.region})
                    </p>
                    <p className="text-xs text-gray-500 mt-1">{site.address}</p>
                    <p className="text-[10px] font-mono text-gray-400 mt-1">Coords: {site.latitude}, {site.longitude}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

            {/* Draw Circuit Polylines */}
            {filteredCircuits.map(c => {
              const latA = c.endpoint_a_details?.latitude;
              const lngA = c.endpoint_a_details?.longitude;
              const latB = c.endpoint_b_details?.latitude;
              const lngB = c.endpoint_b_details?.longitude;

              if (isValidCoord(latA, lngA) && isValidCoord(latB, lngB)) {
                const startPos = [parseFloat(latA), parseFloat(lngA)];
                const endPos = [parseFloat(latB), parseFloat(lngB)];
                const midLat = (startPos[0] + endPos[0]) / 2;
                const midLng = (startPos[1] + endPos[1]) / 2;

                const angle = getAngle(startPos[0], startPos[1], endPos[0], endPos[1]);
                const rotation = 90 - angle;

                const color = getVendorColor(c.vendor_details?.name);
                const lineStyle = getCircuitLineStyle(c.type);
                const opacity = getLineOpacity(c.status);

                const arrowIcon = L.divIcon({
                  html: `
                    <div style="transform: rotate(${rotation}deg); display: flex; align-items: center; justify-content: center; opacity: ${opacity};">
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="${color}" style="filter: drop-shadow(0px 1px 2px rgba(0,0,0,0.35));">
                        <path d="M12 2L2 22l10-6 10 6z" />
                      </svg>
                    </div>
                  `,
                  className: 'custom-arrow-icon',
                  iconSize: [14, 14],
                  iconAnchor: [7, 7]
                });

                return (
                  <React.Fragment key={c.id}>
                    <Polyline 
                      positions={[startPos, endPos]}
                      color={color}
                      weight={lineStyle.weight}
                      dashArray={lineStyle.dashArray}
                      opacity={opacity}
                    >
                      {/* Hover text showing Circuit ID and speed (Bandwidth) */}
                      <Tooltip sticky>
                        <span className="font-sans text-xs font-bold text-gray-900">
                          {c.circuit_id} ({c.bandwidth_mbps} Mbps)
                        </span>
                      </Tooltip>

                      {/* Popup with full details on click */}
                      <Popup>
                        <div className="font-sans p-2 text-sm max-w-xs">
                          <h3 className="font-bold text-blue-900 text-base border-b border-gray-100 pb-1 mb-2">
                            Circuit {c.circuit_id}
                          </h3>
                          <div className="space-y-1">
                            <p className="text-gray-700"><span className="font-semibold text-gray-500">Type:</span> {c.type}</p>
                            <p className="text-gray-700"><span className="font-semibold text-gray-500">Speed (Bandwidth):</span> {c.bandwidth_mbps} Mbps</p>
                            <p className="text-gray-700"><span className="font-semibold text-gray-500">Vendor:</span> {c.vendor_details?.name || 'N/A'}</p>
                            <p className="text-gray-700"><span className="font-semibold text-gray-500">Status:</span> 
                              <span className={`px-2 py-0.5 ml-1.5 rounded text-[10px] font-bold ${
                                c.status === 'Active' ? 'bg-green-100 text-green-700' :
                                c.status === 'Ceased' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                              }`}>{c.status}</span>
                            </p>
                            <p className="text-xs text-gray-500 pt-2.5 border-t border-gray-100 mt-2 font-medium">
                              Endpoints: {c.endpoint_a_details?.name} ⟷ {c.endpoint_b_details?.name}
                            </p>
                          </div>
                        </div>
                      </Popup>
                    </Polyline>

                    {/* Midpoint Directional Arrow */}
                    <Marker position={[midLat, midLng]} icon={arrowIcon} keyboard={false} interactive={false} />
                  </React.Fragment>
                );
              }
              return null;
            })}
          </MapContainer>

          {/* Collapsible Map Legend */}
          <div className="absolute bottom-6 right-6 z-30 bg-white/95 backdrop-blur-md p-4 rounded-xl border border-gray-200 shadow-xl text-xs w-60 select-none pointer-events-auto">
            <h4 className="font-bold text-gray-800 mb-2 flex items-center gap-1.5 border-b border-gray-100 pb-1.5">
              <Layers size={13} className="text-blue-600" />
              <span>Map Legend</span>
            </h4>
            
            <div className="space-y-3">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Vendors (Colors)</span>
                <div className="space-y-1 font-semibold text-gray-700">
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#00A6CA]"></span><span>AT&T</span></div>
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#CD104D]"></span><span>Verizon</span></div>
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#6400AA]"></span><span>BT</span></div>
                  <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span><span>Other Vendors</span></div>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Circuit Types (Styles)</span>
                <div className="space-y-1.5 font-semibold text-gray-700">
                  <div className="flex items-center justify-between">
                    <span>MPLS</span>
                    <span className="w-20 h-1 bg-gray-800 rounded"></span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Internet</span>
                    <span className="w-20 h-1 border-t-2 border-dashed border-gray-800" style={{ borderStyle: 'dashed', borderWidth: '2px', strokeDasharray: '2,4' }}></span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>SDWAN</span>
                    <span className="w-20 h-1 border-t-2 border-dashed border-gray-800" style={{ borderStyle: 'dashed', borderWidth: '2px', strokeDasharray: '6,6' }}></span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Point-to-Point</span>
                    <span className="w-20 h-1 border-t-2 border-dashed border-gray-800" style={{ borderStyle: 'dashed', borderWidth: '2px', strokeDasharray: '10,3,2,3' }}></span>
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-100 pt-1.5 flex justify-between text-[9px] font-bold text-gray-400">
                <span>Under Const: Faded (60%)</span>
                <span>Active: Solid (90%)</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fade-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in { animation: fade-in 0.15s ease-out forwards; }
      `}} />
    </div>
  );
}
