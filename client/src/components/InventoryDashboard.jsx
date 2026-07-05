import React, { useState, useEffect } from 'react';
import { Network, Server, Globe, Search, Plus, MoreVertical, Edit2, Trash2 } from 'lucide-react';
import axios from 'axios';

const API_URL = 'http://localhost:8000/api/inventory';

export default function InventoryDashboard() {
  const [circuits, setCircuits] = useState([]);
  const [loading, setLoading] = useState(true);

  // Mock data for UI development before DB is populated
  const mockCircuits = [
    { id: 1, circuit_id: 'C-MPLS-1001', type: 'MPLS', vendor: 'AT&T', status: 'Active', bandwidth: '1000 Mbps', cost: '$4,500.00' },
    { id: 2, circuit_id: 'C-INT-2099', type: 'Internet', vendor: 'Verizon', status: 'Active', bandwidth: '500 Mbps', cost: '$1,200.00' },
    { id: 3, circuit_id: 'C-SDW-4055', type: 'SDWAN', vendor: 'BT', status: 'Under Construction', bandwidth: '2000 Mbps', cost: '$8,000.00' },
  ];

  useEffect(() => {
    // In a real scenario, we would fetch from API
    // axios.get(`${API_URL}/circuits/`).then(res => setCircuits(res.data)).catch(err => console.error(err));
    setCircuits(mockCircuits);
    setLoading(false);
  }, []);

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans">
      
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col shadow-xl">
        <div className="p-6 flex items-center gap-3">
          <Network className="text-blue-400" size={28} />
          <h1 className="text-xl font-bold tracking-wide">NetCircuits</h1>
        </div>
        <nav className="flex-1 px-4 mt-6 space-y-2">
          <a href="#" className="flex items-center gap-3 px-4 py-3 bg-blue-600 rounded-lg shadow-md transition-all">
            <Server size={20} />
            <span className="font-medium">Inventory</span>
          </a>
          <a href="#" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:bg-slate-800 hover:text-white rounded-lg transition-all">
            <Globe size={20} />
            <span className="font-medium">Map View</span>
          </a>
        </nav>
        <div className="p-4 border-t border-slate-800 text-sm text-slate-500">
          AD User: <b>Admin</b>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10">
          <h2 className="text-2xl font-semibold text-gray-800">Inventory Dashboard</h2>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" 
                placeholder="Search circuits..." 
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-64 shadow-sm"
              />
            </div>
            <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium shadow-md transition-all">
              <Plus size={18} />
              New Circuit
            </button>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="flex-1 overflow-auto p-8">
          
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Total Circuits</p>
                <h3 className="text-3xl font-bold text-gray-800">3</h3>
              </div>
              <div className="p-3 bg-blue-50 rounded-full text-blue-600">
                <Network size={24} />
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Active Circuits</p>
                <h3 className="text-3xl font-bold text-gray-800">2</h3>
              </div>
              <div className="p-3 bg-green-50 rounded-full text-green-600">
                <Server size={24} />
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Monthly Spend</p>
                <h3 className="text-3xl font-bold text-gray-800">$13,700</h3>
              </div>
              <div className="p-3 bg-purple-50 rounded-full text-purple-600">
                <Globe size={24} />
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-sm font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="px-6 py-4">Circuit ID</th>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Vendor</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Bandwidth</th>
                  <th className="px-6 py-4">Cost/Mo</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {circuits.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900">{c.circuit_id}</td>
                    <td className="px-6 py-4 text-gray-600">{c.type}</td>
                    <td className="px-6 py-4 text-gray-600">{c.vendor}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        c.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{c.bandwidth}</td>
                    <td className="px-6 py-4 text-gray-600 font-medium">{c.cost}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2 text-gray-400">
                        <button className="hover:text-blue-600 transition-colors p-1"><Edit2 size={16} /></button>
                        <button className="hover:text-red-600 transition-colors p-1"><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      </main>
    </div>
  );
}
