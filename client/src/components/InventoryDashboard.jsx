import React, { useState, useEffect, useRef } from 'react';
import { Network, Server, Globe, Search, Plus, X, Edit2, Trash2, Upload, Filter, FileSpreadsheet } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';

const API_URL = 'http://localhost:8000/api/inventory';

export default function InventoryDashboard() {
  const [circuits, setCircuits] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [sites, setSites] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({ vendor: '', status: '', type: '' });
  const [showFilters, setShowFilters] = useState(false);

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedCircuit, setSelectedCircuit] = useState(null);
  const [formMode, setFormMode] = useState('add');
  
  // Excel Upload State
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    circuit_id: '', type: 'MPLS', vendor: '', status: 'Active', bandwidth_mbps: '', 
    endpoint_a: '', endpoint_b: '', install_date: '', cease_date: '', last_mile_provider: '',
    financials: { base_cost: '', tax_percentage: '0', other_cost: '0', currency: 'USD', billing_period: 'Monthly' },
    contracts: []
  });
  
  const [contractData, setContractData] = useState({ 
    contract_type: 'Fixed', start_date: '', end_date: '', coupa_number: '', budget_reference: '', spend_remaining: '', is_active: true 
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [circuitRes, vendorRes, siteRes] = await Promise.all([
        axios.get(`${API_URL}/circuits/`),
        axios.get(`${API_URL}/vendors/`),
        axios.get(`${API_URL}/sites/`)
      ]);
      setCircuits(circuitRes.data);
      setVendors(vendorRes.data);
      setSites(siteRes.data);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
    setLoading(false);
  };

  const filteredCircuits = circuits.filter(c => {
    if (filters.vendor && c.vendor.toString() !== filters.vendor) return false;
    if (filters.status && c.status !== filters.status) return false;
    if (filters.type && c.type !== filters.type) return false;
    
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const vendorName = c.vendor_details?.name?.toLowerCase() || '';
    const cityA = c.endpoint_a_details?.location_details?.city?.toLowerCase() || '';
    const cityB = c.endpoint_b_details?.location_details?.city?.toLowerCase() || '';
    
    return (
      c.circuit_id.toLowerCase().includes(q) ||
      c.type.toLowerCase().includes(q) ||
      c.status.toLowerCase().includes(q) ||
      vendorName.includes(q) ||
      c.bandwidth_mbps.toString().includes(q) ||
      cityA.includes(q) ||
      cityB.includes(q)
    );
  });

  const activeCount = circuits.filter(c => c.status === 'Active').length;
  const totalSpend = circuits.reduce((sum, c) => sum + (c.financials ? parseFloat(c.financials.total_cost) : 0), 0);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const fd = new FormData();
    fd.append('file', file);
    
    setUploading(true);
    try {
      const res = await axios.post(`${API_URL}/circuits/upload/`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      alert(res.data.message);
      if(res.data.errors && res.data.errors.length > 0) {
        console.warn("Upload Errors:", res.data.errors);
        alert("Some rows had errors. Check console.");
      }
      fetchData();
    } catch (err) {
      alert("Error uploading Excel file: " + (err.response?.data?.error || err.message));
    }
    setUploading(false);
    e.target.value = null; 
  };

  const openAddForm = () => {
    setFormMode('add');
    setFormData({ 
      circuit_id: '', type: 'MPLS', vendor: vendors[0]?.id || '', status: 'Active', bandwidth_mbps: '', 
      endpoint_a: sites[0]?.id || '', endpoint_b: sites[0]?.id || '', install_date: '', cease_date: '', last_mile_provider: '',
      financials: { base_cost: '', tax_percentage: '0', other_cost: '0', currency: 'USD', billing_period: 'Monthly' },
      contracts: []
    });
    setContractData({ contract_type: 'Fixed', start_date: '', end_date: '', coupa_number: '', budget_reference: '', spend_remaining: '', is_active: true });
    setIsFormOpen(true);
  };

  const openEditForm = (circuit, e) => {
    e.stopPropagation();
    setFormMode('edit');
    setSelectedCircuit(circuit);
    setFormData({
      circuit_id: circuit.circuit_id, type: circuit.type, vendor: circuit.vendor, status: circuit.status,
      bandwidth_mbps: circuit.bandwidth_mbps, endpoint_a: circuit.endpoint_a, endpoint_b: circuit.endpoint_b,
      install_date: circuit.install_date || '', cease_date: circuit.cease_date || '', last_mile_provider: circuit.last_mile_provider || '',
      financials: circuit.financials || { base_cost: '', tax_percentage: '0', other_cost: '0', currency: 'USD', billing_period: 'Monthly' },
      contracts: circuit.contracts || []
    });
    const c = circuit.contracts && circuit.contracts.length > 0 ? circuit.contracts[0] : { contract_type: 'Fixed', start_date: '', end_date: '', coupa_number: '', budget_reference: '', spend_remaining: '', is_active: true };
    setContractData(c);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData };
      
      // Auto-calculate Total Cost before sending
      if (payload.financials.base_cost) {
        const base = parseFloat(payload.financials.base_cost || 0);
        const tax = parseFloat(payload.financials.tax_percentage || 0);
        const other = parseFloat(payload.financials.other_cost || 0);
        payload.financials.total_cost = base + (base * tax / 100) + other;
      } else {
        delete payload.financials;
      }
      
      // Handle empty dates
      if (!payload.install_date) delete payload.install_date;
      if (!payload.cease_date) delete payload.cease_date;
      if (!payload.last_mile_provider) delete payload.last_mile_provider;

      // Ensure contract Data has start_date if it has coupa number
      if (contractData.coupa_number) {
         if(!contractData.start_date) {
            alert("Contract Start Date is required if Coupa Number is provided.");
            return;
         }
         let cleanContract = {...contractData};
         if(!cleanContract.spend_remaining) delete cleanContract.spend_remaining;
         if(!cleanContract.budget_reference) delete cleanContract.budget_reference;
         if(!cleanContract.end_date) delete cleanContract.end_date;
         
         payload.contracts = [cleanContract];
      } else {
         delete payload.contracts;
      }

      if (formMode === 'add') {
        await axios.post(`${API_URL}/circuits/`, payload);
      } else {
        await axios.put(`${API_URL}/circuits/${selectedCircuit.id}/`, payload);
      }
      setIsFormOpen(false);
      fetchData();
    } catch(err) {
      console.error(err);
      alert("Error saving circuit. Check console.");
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if(window.confirm('Are you sure you want to delete this circuit?')) {
      await axios.delete(`${API_URL}/circuits/${id}/`);
      fetchData();
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans relative">
      <aside className="w-64 bg-white text-gray-900 flex flex-col border-r border-gray-200 shadow-sm z-20">
        <div className="p-6 flex items-center gap-3">
          <Network className="text-blue-600" size={28} />
          <h1 className="text-xl font-bold tracking-wide text-gray-800">NetCircuits</h1>
        </div>
        <nav className="flex-1 px-4 mt-6 space-y-2">
          <Link to="/" className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg font-semibold"><Server size={20} /><span>Inventory</span></Link>
          <Link to="/map" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium"><Globe size={20} /><span>Map View</span></Link>
        </nav>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10">
          <h2 className="text-2xl font-semibold text-gray-800">Inventory Dashboard</h2>
          <div className="flex items-center gap-4">
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" placeholder="Quick Search..." 
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 w-64"
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            
            <button onClick={() => setShowFilters(!showFilters)} className={`p-2 rounded-lg border ${showFilters ? 'bg-blue-50 border-blue-200 text-blue-700' : 'border-gray-300 text-gray-600 hover:bg-gray-50'}`}>
              <Filter size={20} />
            </button>
            <div className="h-6 w-px bg-gray-300 mx-1"></div>
            
            <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
            <button onClick={() => fileInputRef.current.click()} disabled={uploading} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium shadow-md transition-all">
              <FileSpreadsheet size={18} />
              {uploading ? 'Uploading...' : 'Excel Upload'}
            </button>

            <button onClick={openAddForm} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium shadow-md transition-all">
              <Plus size={18} /> New Circuit
            </button>
          </div>
        </header>

        {showFilters && (
          <div className="bg-white border-b border-gray-200 px-8 py-4 flex gap-4 animate-fade-in items-end shadow-sm">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Vendor</label>
              <select value={filters.vendor} onChange={e => setFilters({...filters, vendor: e.target.value})} className="border border-gray-300 rounded-md px-3 py-1.5 text-sm w-48">
                <option value="">All Vendors</option>
                {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Status</label>
              <select value={filters.status} onChange={e => setFilters({...filters, status: e.target.value})} className="border border-gray-300 rounded-md px-3 py-1.5 text-sm w-48">
                <option value="">All Statuses</option>
                <option>Active</option>
                <option>Ceased</option>
                <option>Under Construction</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Type</label>
              <select value={filters.type} onChange={e => setFilters({...filters, type: e.target.value})} className="border border-gray-300 rounded-md px-3 py-1.5 text-sm w-48">
                <option value="">All Types</option>
                <option>MPLS</option>
                <option>Internet</option>
                <option>SDWAN</option>
              </select>
            </div>
            <button onClick={() => setFilters({ vendor: '', status: '', type: '' })} className="text-sm text-blue-600 hover:underline mb-1">Clear Filters</button>
          </div>
        )}

        <div className="flex-1 overflow-auto p-8 bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
              <div><p className="text-sm font-medium text-gray-500 mb-1">Total Circuits</p><h3 className="text-3xl font-bold">{circuits.length}</h3></div>
              <div className="p-3 bg-blue-50 rounded-full text-blue-600"><Network size={24} /></div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
              <div><p className="text-sm font-medium text-gray-500 mb-1">Active Circuits</p><h3 className="text-3xl font-bold">{activeCount}</h3></div>
              <div className="p-3 bg-green-50 rounded-full text-green-600"><Server size={24} /></div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
              <div><p className="text-sm font-medium text-gray-500 mb-1">Monthly Spend</p><h3 className="text-3xl font-bold">${totalSpend.toLocaleString()}</h3></div>
              <div className="p-3 bg-purple-50 rounded-full text-purple-600"><Globe size={24} /></div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-sm font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="px-6 py-4">Circuit ID</th><th className="px-6 py-4">Type</th><th className="px-6 py-4">Vendor</th>
                  <th className="px-6 py-4">Status</th><th className="px-6 py-4">Bandwidth</th><th className="px-6 py-4">Cost/Mo</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredCircuits.map((c) => (
                  <tr key={c.id} onClick={() => {setSelectedCircuit(c); setIsDetailsOpen(true);}} className="hover:bg-blue-50 cursor-pointer transition-colors">
                    <td className="px-6 py-4 font-bold text-blue-600">{c.circuit_id}</td>
                    <td className="px-6 py-4 text-gray-600">{c.type}</td>
                    <td className="px-6 py-4 text-gray-600">{c.vendor_details?.name}</td>
                    <td className="px-6 py-4"><span className={`px-3 py-1 rounded-full text-xs font-medium ${c.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{c.status}</span></td>
                    <td className="px-6 py-4 text-gray-600">{c.bandwidth_mbps} Mbps</td>
                    <td className="px-6 py-4 text-gray-600 font-medium">{c.financials ? `$${parseFloat(c.financials.total_cost).toLocaleString()}` : 'N/A'}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-3 text-gray-400">
                        <button onClick={(e) => openEditForm(c, e)} className="hover:text-blue-600 transition-colors"><Edit2 size={16} /></button>
                        <button onClick={(e) => handleDelete(c.id, e)} className="hover:text-red-600 transition-colors"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Side Drawer: Details */}
      {isDetailsOpen && selectedCircuit && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black opacity-30" onClick={() => setIsDetailsOpen(false)}></div>
          <div className="relative w-[400px] bg-white h-full shadow-2xl flex flex-col transform transition-transform animate-slide-left">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-xl font-bold text-gray-800">{selectedCircuit.circuit_id}</h3>
              <button onClick={() => setIsDetailsOpen(false)} className="text-gray-500 hover:text-gray-800"><X size={20}/></button>
            </div>
            <div className="p-6 flex-1 overflow-auto space-y-6">
              
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">General Info</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div><p className="text-sm text-gray-500">Type</p><p className="font-semibold text-gray-900">{selectedCircuit.type}</p></div>
                  <div><p className="text-sm text-gray-500">Status</p><span className="text-green-600 font-semibold">{selectedCircuit.status}</span></div>
                  <div><p className="text-sm text-gray-500">Bandwidth</p><p className="font-semibold text-gray-900">{selectedCircuit.bandwidth_mbps} Mbps</p></div>
                  <div><p className="text-sm text-gray-500">Vendor</p><p className="font-semibold text-gray-900">{selectedCircuit.vendor_details?.name}</p></div>
                  <div><p className="text-sm text-gray-500">Install Date</p><p className="font-semibold text-gray-900">{selectedCircuit.install_date || 'N/A'}</p></div>
                  <div><p className="text-sm text-gray-500">Cease Date</p><p className="font-semibold text-gray-900">{selectedCircuit.cease_date || 'N/A'}</p></div>
                </div>
              </div>
              <hr className="border-gray-100"/>
              
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Connectivity</h4>
                <div className="space-y-3">
                  <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                    <p className="text-xs text-blue-500 font-bold">ENDPOINT A</p>
                    <p className="font-semibold text-blue-900">{selectedCircuit.endpoint_a_details?.name}</p>
                    <p className="text-sm text-blue-700">{selectedCircuit.endpoint_a_details?.location_details?.city}, {selectedCircuit.endpoint_a_details?.location_details?.country}</p>
                  </div>
                  <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-100">
                    <p className="text-xs text-indigo-500 font-bold">ENDPOINT B</p>
                    <p className="font-semibold text-indigo-900">{selectedCircuit.endpoint_b_details?.name}</p>
                    <p className="text-sm text-indigo-700">{selectedCircuit.endpoint_b_details?.location_details?.city}, {selectedCircuit.endpoint_b_details?.location_details?.country}</p>
                  </div>
                </div>
              </div>

              <hr className="border-gray-100"/>
              
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Financials & Commercials</h4>
                {selectedCircuit.financials ? (
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                    <div className="flex justify-between mb-2"><span className="text-gray-500">Billing Period</span><span className="font-medium">{selectedCircuit.financials.billing_period}</span></div>
                    <div className="flex justify-between mb-2"><span className="text-gray-500">Base Cost</span><span className="font-medium">${selectedCircuit.financials.base_cost}</span></div>
                    <div className="flex justify-between mb-2"><span className="text-gray-500">Taxes/Other</span><span className="font-medium">${selectedCircuit.financials.other_cost}</span></div>
                    <div className="flex justify-between pt-2 border-t border-gray-200 mt-2 font-bold text-lg text-gray-900">
                      <span>Total ({selectedCircuit.financials.currency})</span><span>${selectedCircuit.financials.total_cost}</span>
                    </div>
                  </div>
                ) : <p className="text-sm text-gray-400 italic">No financial data assigned.</p>}
                
                {selectedCircuit.contracts && selectedCircuit.contracts.length > 0 && (
                  <div className="bg-amber-50 p-4 rounded-lg border border-amber-200 mt-4">
                    <p className="text-xs text-amber-600 font-bold mb-2">ACTIVE CONTRACT</p>
                    <div className="flex justify-between mb-1"><span className="text-gray-600 text-sm">Type</span><span className="font-medium text-sm">{selectedCircuit.contracts[0].contract_type}</span></div>
                    <div className="flex justify-between mb-1"><span className="text-gray-600 text-sm">Coupa PO</span><span className="font-medium text-sm">{selectedCircuit.contracts[0].coupa_number}</span></div>
                    <div className="flex justify-between mb-1"><span className="text-gray-600 text-sm">Budget Ref</span><span className="font-medium text-sm">{selectedCircuit.contracts[0].budget_reference || 'N/A'}</span></div>
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center py-10">
          <div className="absolute inset-0 bg-black opacity-50" onClick={() => setIsFormOpen(false)}></div>
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-4xl overflow-hidden animate-fade-in flex flex-col max-h-full">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-bold text-gray-800">{formMode === 'add' ? 'Add New Circuit' : 'Edit Circuit'}</h3>
              <button onClick={() => setIsFormOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
            </div>
            
            <form onSubmit={handleFormSubmit} className="flex-1 overflow-auto p-8 space-y-8 bg-gray-50">
              
              {/* General Info */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Network size={18} className="text-blue-500"/> 1. General Information</h4>
                <div className="grid grid-cols-3 gap-5">
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Circuit ID</label><input type="text" required value={formData.circuit_id} onChange={e => setFormData({...formData, circuit_id: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
                    <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option>MPLS</option><option>Internet</option><option>SDWAN</option><option>Point-to-Point</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Status</label>
                    <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option>Active</option><option>Ceased</option><option>Under Construction</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Bandwidth (Mbps)</label><input type="number" required value={formData.bandwidth_mbps} onChange={e => setFormData({...formData, bandwidth_mbps: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Install Date</label><input type="date" value={formData.install_date} onChange={e => setFormData({...formData, install_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Cease Date</label><input type="date" value={formData.cease_date} onChange={e => setFormData({...formData, cease_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                </div>
              </div>

              {/* Endpoints & Vendor */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Globe size={18} className="text-blue-500"/> 2. Connectivity & Vendors</h4>
                <div className="grid grid-cols-2 gap-5 mb-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Primary Vendor</label>
                    <select required value={formData.vendor} onChange={e => setFormData({...formData, vendor: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option value="" disabled>Select Vendor</option>
                      {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Last Mile Provider (Optional)</label>
                    <select value={formData.last_mile_provider} onChange={e => setFormData({...formData, last_mile_provider: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option value="">None / Same as Primary</option>
                      {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-blue-600 mb-1">Endpoint A (Site)</label>
                    <select required value={formData.endpoint_a} onChange={e => setFormData({...formData, endpoint_a: e.target.value})} className="w-full border border-blue-200 rounded-md px-3 py-2 bg-blue-50">
                      <option value="" disabled>Select Site</option>
                      {sites.map(s => <option key={s.id} value={s.id}>{s.name} ({s.location_details?.city})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-indigo-600 mb-1">Endpoint B (Site)</label>
                    <select required value={formData.endpoint_b} onChange={e => setFormData({...formData, endpoint_b: e.target.value})} className="w-full border border-indigo-200 rounded-md px-3 py-2 bg-indigo-50">
                      <option value="" disabled>Select Site</option>
                      {sites.map(s => <option key={s.id} value={s.id}>{s.name} ({s.location_details?.city})</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Financials */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Server size={18} className="text-blue-500"/> 3. Financials (Optional)</h4>
                <div className="grid grid-cols-4 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Billing Period</label>
                    <select value={formData.financials.billing_period} onChange={e => setFormData({...formData, financials: {...formData.financials, billing_period: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option>Monthly</option><option>Quarterly</option><option>Yearly</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Currency</label>
                    <select value={formData.financials.currency} onChange={e => setFormData({...formData, financials: {...formData.financials, currency: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option>USD</option><option>EUR</option><option>GBP</option><option>INR</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Base Cost</label><input type="number" step="0.01" value={formData.financials.base_cost} onChange={e => setFormData({...formData, financials: {...formData.financials, base_cost: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Tax %</label><input type="number" step="0.1" value={formData.financials.tax_percentage} onChange={e => setFormData({...formData, financials: {...formData.financials, tax_percentage: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Other Costs</label><input type="number" step="0.01" value={formData.financials.other_cost} onChange={e => setFormData({...formData, financials: {...formData.financials, other_cost: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                </div>
              </div>

              {/* Contracts/Commercials */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-4">
                <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Server size={18} className="text-blue-500"/> 4. Commercial & SOA Documents (Optional)</h4>
                <div className="grid grid-cols-3 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Contract Type</label>
                    <select value={contractData.contract_type} onChange={e => setContractData({...contractData, contract_type: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option>Fixed</option><option>Month to Month</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Coupa PO Number</label><input type="text" value={contractData.coupa_number} onChange={e => setContractData({...contractData, coupa_number: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Budget Reference</label><input type="text" value={contractData.budget_reference} onChange={e => setContractData({...contractData, budget_reference: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Start Date</label><input type="date" value={contractData.start_date} onChange={e => setContractData({...contractData, start_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">End Date</label><input type="date" value={contractData.end_date} onChange={e => setContractData({...contractData, end_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50" /></div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Status</label>
                    <select value={contractData.is_active} onChange={e => setContractData({...contractData, is_active: e.target.value === 'true'})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50">
                      <option value="true">Active</option><option value="false">Inactive</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="sticky bottom-0 bg-white pt-4 pb-2 border-t border-gray-200 mt-6 flex justify-end gap-3 z-10">
                <button type="button" onClick={() => setIsFormOpen(false)} className="px-6 py-2.5 border border-gray-300 rounded-md text-gray-700 font-semibold hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-6 py-2.5 bg-blue-600 text-white rounded-md font-semibold hover:bg-blue-700 shadow-md">Save Complete Record</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes slide-left { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .animate-slide-left { animation: slide-left 0.3s ease-out forwards; }
        @keyframes fade-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fade-in { animation: fade-in 0.2s ease-out forwards; }
      `}} />
    </div>
  );
}
