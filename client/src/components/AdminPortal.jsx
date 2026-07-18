import React, { useState, useEffect } from 'react';
import { Network, Server, Globe, Shield, Plus, Trash2, X, MapPin, Building2, Compass, ClipboardList, Receipt } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';

const API_URL = 'http://localhost:8000/api/inventory';

export default function AdminPortal() {
  const routerLocation = useLocation();
  const [activeTab, setActiveTab] = useState('locations'); // locations, sites, vendors

  // Data states
  const [locations, setLocations] = useState([]);
  const [sites, setSites] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form states
  const [locationForm, setLocationForm] = useState({ region: '', country: '', city: '' });
  const [siteForm, setSiteForm] = useState({ name: '', address: '', latitude: '', longitude: '', location: '' });
  const [vendorForm, setVendorForm] = useState({ name: '', details: '' });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [locRes, siteRes, venRes] = await Promise.all([
        axios.get(`${API_URL}/locations/`),
        axios.get(`${API_URL}/sites/`),
        axios.get(`${API_URL}/vendors/`)
      ]);
      setLocations(locRes.data);
      setSites(siteRes.data);
      setVendors(venRes.data);
    } catch (error) {
      console.error("Error fetching admin data:", error);
    }
    setLoading(false);
  };

  const handleAddLocation = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/locations/`, locationForm);
      setLocationForm({ region: '', country: '', city: '' });
      fetchData();
      alert('Location added successfully!');
    } catch (error) {
      console.error(error);
      alert('Error adding location: ' + (error.response?.data ? JSON.stringify(error.response.data) : error.message));
    }
  };

  const handleAddSite = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...siteForm };
      if (!payload.latitude) delete payload.latitude;
      if (!payload.longitude) delete payload.longitude;
      await axios.post(`${API_URL}/sites/`, payload);
      setSiteForm({ name: '', address: '', latitude: '', longitude: '', location: locations[0]?.id || '' });
      fetchData();
      alert('Site added successfully!');
    } catch (error) {
      console.error(error);
      alert('Error adding site: ' + (error.response?.data ? JSON.stringify(error.response.data) : error.message));
    }
  };

  const handleAddVendor = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/vendors/`, vendorForm);
      setVendorForm({ name: '', details: '' });
      fetchData();
      alert('Vendor added successfully!');
    } catch (error) {
      console.error(error);
      alert('Error adding vendor: ' + (error.response?.data ? JSON.stringify(error.response.data) : error.message));
    }
  };

  const handleDeleteLocation = async (id) => {
    if (window.confirm('Are you sure? This will delete all sites under this location.')) {
      try {
        await axios.delete(`${API_URL}/locations/${id}/`);
        fetchData();
      } catch (error) {
        alert('Error deleting location: ' + error.message);
      }
    }
  };

  const handleDeleteSite = async (id) => {
    if (window.confirm('Are you sure you want to delete this site?')) {
      try {
        await axios.delete(`${API_URL}/sites/${id}/`);
        fetchData();
      } catch (error) {
        alert('Error deleting site: ' + error.message);
      }
    }
  };

  const handleDeleteVendor = async (id) => {
    if (window.confirm('Are you sure you want to delete this vendor?')) {
      try {
        await axios.delete(`${API_URL}/vendors/${id}/`);
        fetchData();
      } catch (error) {
        alert('Error deleting vendor: ' + error.message);
      }
    }
  };

  // Set default location dropdown selection once locations are loaded
  useEffect(() => {
    if (locations.length > 0 && !siteForm.location) {
      setSiteForm(prev => ({ ...prev, location: locations[0].id }));
    }
  }, [locations]);

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans relative">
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
          <Link to="/map" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium">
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
          <Link to="/admin" className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg font-semibold">
            <Shield size={20} />
            <span>Admin Portal</span>
          </Link>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10 shadow-sm">
          <h2 className="text-2xl font-semibold text-gray-800">Admin Portal</h2>
          <span className="text-sm font-medium text-gray-500 bg-gray-100 px-3 py-1 rounded-full flex items-center gap-1.5">
            <Shield size={14} className="text-blue-600"/> Administrator Mode
          </span>
        </header>

        {/* Tab Selector */}
        <div className="bg-white border-b border-gray-200 px-8 py-2 flex gap-4">
          <button
            onClick={() => setActiveTab('locations')}
            className={`px-4 py-3 border-b-2 font-medium text-sm transition-all flex items-center gap-2 ${activeTab === 'locations' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            <Compass size={16} />
            Locations ({locations.length})
          </button>
          <button
            onClick={() => setActiveTab('sites')}
            className={`px-4 py-3 border-b-2 font-medium text-sm transition-all flex items-center gap-2 ${activeTab === 'sites' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            <MapPin size={16} />
            Sites/Endpoints ({sites.length})
          </button>
          <button
            onClick={() => setActiveTab('vendors')}
            className={`px-4 py-3 border-b-2 font-medium text-sm transition-all flex items-center gap-2 ${activeTab === 'vendors' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            <Building2 size={16} />
            Vendors ({vendors.length})
          </button>
        </div>

        {/* Grid layout containing forms & current listings */}
        <div className="flex-1 overflow-auto p-8 bg-gray-50">
          {activeTab === 'locations' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Form Card */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2"><Plus size={18} className="text-blue-600" /> Add Location</h3>
                <form onSubmit={handleAddLocation} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Region</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., EMEA, APAC, AMER"
                      value={locationForm.region}
                      onChange={e => setLocationForm({ ...locationForm, region: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Country</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., United Kingdom"
                      value={locationForm.country}
                      onChange={e => setLocationForm({ ...locationForm, country: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">City</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., London"
                      value={locationForm.city}
                      onChange={e => setLocationForm({ ...locationForm, city: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-md font-semibold transition-all">
                    Create Location
                  </button>
                </form>
              </div>

              {/* Data Table List Card */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-bold text-gray-800">Current Locations</h3>
                </div>
                <div className="flex-1 overflow-auto max-h-[500px]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        <th className="px-6 py-3">City</th>
                        <th className="px-6 py-3">Country</th>
                        <th className="px-6 py-3">Region</th>
                        <th className="px-6 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {locations.map(loc => (
                        <tr key={loc.id} className="hover:bg-gray-50 text-sm">
                          <td className="px-6 py-3 font-semibold text-gray-900">{loc.city}</td>
                          <td className="px-6 py-3 text-gray-600">{loc.country}</td>
                          <td className="px-6 py-3 text-gray-600">{loc.region}</td>
                          <td className="px-6 py-3 text-right">
                            <button onClick={() => handleDeleteLocation(loc.id)} className="text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {locations.length === 0 && (
                        <tr><td colSpan="4" className="text-center py-6 text-gray-400 italic">No locations configured yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sites' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Form Card */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2"><Plus size={18} className="text-blue-600" /> Add Site / Endpoint</h3>
                {locations.length === 0 ? (
                  <p className="text-amber-600 bg-amber-50 p-3 rounded-lg border border-amber-100 text-sm">
                    Please configure at least one <strong>Location</strong> before adding sites.
                  </p>
                ) : (
                  <form onSubmit={handleAddSite} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Site/Endpoint Name</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g., London Datacenter"
                        value={siteForm.name}
                        onChange={e => setSiteForm({ ...siteForm, name: e.target.value })}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Location (City/Country)</label>
                      <select
                        required
                        value={siteForm.location}
                        onChange={e => setSiteForm({ ...siteForm, location: e.target.value })}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                      >
                        {locations.map(loc => (
                          <option key={loc.id} value={loc.id}>{loc.city}, {loc.country} ({loc.region})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Street Address</label>
                      <textarea
                        required
                        rows="2"
                        placeholder="e.g., 242 Great Portland St, London"
                        value={siteForm.address}
                        onChange={e => setSiteForm({ ...siteForm, address: e.target.value })}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          placeholder="e.g., 51.5074"
                          value={siteForm.latitude}
                          onChange={e => setSiteForm({ ...siteForm, latitude: e.target.value })}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
                        <input
                          type="number"
                          step="0.000001"
                          placeholder="e.g., -0.1278"
                          value={siteForm.longitude}
                          onChange={e => setSiteForm({ ...siteForm, longitude: e.target.value })}
                          className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                    <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-md font-semibold transition-all">
                      Create Site
                    </button>
                  </form>
                )}
              </div>

              {/* Data Table List Card */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-bold text-gray-800">Current Sites / Endpoints</h3>
                </div>
                <div className="flex-1 overflow-auto max-h-[500px]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        <th className="px-6 py-3">Site Name</th>
                        <th className="px-6 py-3">Location</th>
                        <th className="px-6 py-3">Coordinates</th>
                        <th className="px-6 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {sites.map(site => (
                        <tr key={site.id} className="hover:bg-gray-50 text-sm">
                          <td className="px-6 py-3 font-semibold text-gray-900">{site.name}</td>
                          <td className="px-6 py-3 text-gray-600">
                            <div>{site.location_details?.city}, {site.location_details?.country}</div>
                            <div className="text-xs text-gray-400">{site.address}</div>
                          </td>
                          <td className="px-6 py-3 text-gray-500 font-mono text-xs">
                            {site.latitude && site.longitude ? `${site.latitude}, ${site.longitude}` : 'N/A'}
                          </td>
                          <td className="px-6 py-3 text-right">
                            <button onClick={() => handleDeleteSite(site.id)} className="text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {sites.length === 0 && (
                        <tr><td colSpan="4" className="text-center py-6 text-gray-400 italic">No sites configured yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vendors' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Form Card */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm h-fit">
                <h3 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2"><Plus size={18} className="text-blue-600" /> Add Vendor</h3>
                <form onSubmit={handleAddVendor} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Vendor Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Colt Technology, AT&T"
                      value={vendorForm.name}
                      onChange={e => setVendorForm({ ...vendorForm, name: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Details (Optional)</label>
                    <textarea
                      rows="3"
                      placeholder="e.g., Main contact details, SLA limits, portal link..."
                      value={vendorForm.details || ''}
                      onChange={e => setVendorForm({ ...vendorForm, details: e.target.value })}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-md font-semibold transition-all">
                    Create Vendor
                  </button>
                </form>
              </div>

              {/* Data Table List Card */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-bold text-gray-800">Current Vendors</h3>
                </div>
                <div className="flex-1 overflow-auto max-h-[500px]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        <th className="px-6 py-3">Vendor Name</th>
                        <th className="px-6 py-3">Details</th>
                        <th className="px-6 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {vendors.map(ven => (
                        <tr key={ven.id} className="hover:bg-gray-50 text-sm">
                          <td className="px-6 py-3 font-semibold text-gray-900">{ven.name}</td>
                          <td className="px-6 py-3 text-gray-600 truncate max-w-xs">{ven.details || 'N/A'}</td>
                          <td className="px-6 py-3 text-right">
                            <button onClick={() => handleDeleteVendor(ven.id)} className="text-gray-400 hover:text-red-600 transition-colors">
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {vendors.length === 0 && (
                        <tr><td colSpan="3" className="text-center py-6 text-gray-400 italic">No vendors configured yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
