import React, { useState, useEffect } from 'react';
import { 
  Network, Server, Globe, Search, Plus, X, Shield, 
  ArrowRight, MessageSquare, Clock, ArrowLeft, Check, 
  AlertCircle, ClipboardList, Send, FileText, Settings, User, Receipt
} from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const API_URL = 'http://localhost:8000/api/inventory';

const NEW_CIRCUIT_STAGES = [
  { id: 'Quotes Request', label: 'Quotes Request', desc: 'Request quotes from multiple vendors' },
  { id: 'Cost Comparison', label: 'Cost Comparison', desc: 'Compare quotes and share with stakeholders' },
  { id: 'Coupa PO', label: 'Coupa PO / Vendor fixed', desc: 'Raise Coupa PO with vendor SOA details' },
  { id: 'SOA Signed', label: 'SOA Signed / Order Locked', desc: 'PO approved, SOA signed and order locked' },
  { id: 'In Delivery', label: 'In Delivery (30-60 Days)', desc: 'Vendor provisioning the physical circuit' },
  { id: 'Cage Scheduling', label: 'Cage Scheduling', desc: 'Schedule in-building cage changes from vendor location' },
  { id: 'Completed', label: 'Order Completed', desc: 'Circuit delivered and active' }
];

const CEASE_STAGES = [
  { id: 'Cease Requested', label: 'Cease Requested', desc: 'Submit cease request to the vendor' },
  { id: 'Pending Vendor Processing', label: 'Pending Vendor Processing', desc: 'Vendor processing cease request (takes ~1 month)' },
  { id: 'Completed', label: 'Cease Completed', desc: 'Circuit ceased and billing stopped' }
];

const getStatusStyle = (status) => {
  switch (status) {
    case 'Completed':
      return 'bg-green-100 text-green-700 border border-green-200';
    case 'Cancelled':
      return 'bg-red-100 text-red-700 border border-red-200';
    case 'In Progress':
      return 'bg-blue-100 text-blue-700 border border-blue-200';
    default:
      return 'bg-gray-100 text-gray-700 border border-gray-200';
  }
};

export default function OrderTrack() {
  const [orders, setOrders] = useState([]);
  const [activeCircuits, setActiveCircuits] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  
  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('All'); // 'All', 'New', 'Cease'
  const [filterStatus, setFilterStatus] = useState('All'); // 'All', 'In Progress', 'Completed'

  // Comments
  const [newComment, setNewComment] = useState('');
  const [authorName, setAuthorName] = useState('User');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newOrderType, setNewOrderType] = useState('New'); // 'New' or 'Cease'
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // New Circuit Form State
  const [newCircuitData, setNewCircuitData] = useState({
    circuit_id: '',
    type: 'MPLS',
    vendor: '',
    bandwidth_mbps: '',
    endpoint_a: '',
    endpoint_b: '',
    install_date: '',
    financials: {
      base_cost: '',
      tax_percentage: '0.00',
      other_cost: '0.00',
      currency: 'USD',
      billing_period: 'Monthly'
    }
  });

  // Cease Form State
  const [ceaseCircuitId, setCeaseCircuitId] = useState('');

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [ordersRes, circuitsRes, vendorsRes, sitesRes] = await Promise.all([
        axios.get(`${API_URL}/orders/`),
        axios.get(`${API_URL}/circuits/`),
        axios.get(`${API_URL}/vendors/`),
        axios.get(`${API_URL}/sites/`)
      ]);
      setOrders(ordersRes.data);
      // Filter out only active circuits that can be ceased
      setActiveCircuits(circuitsRes.data.filter(c => c.status === 'Active'));
      setVendors(vendorsRes.data);
      setSites(sitesRes.data);

      // Select first order by default if available
      if (ordersRes.data.length > 0) {
        setSelectedOrder(ordersRes.data[0]);
      }
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOrders = async (selectId = null) => {
    try {
      const res = await axios.get(`${API_URL}/orders/`);
      setOrders(res.data);
      if (selectId) {
        const updated = res.data.find(o => o.id === selectId);
        if (updated) setSelectedOrder(updated);
      } else if (selectedOrder) {
        const updated = res.data.find(o => o.id === selectedOrder.id);
        if (updated) setSelectedOrder(updated);
      }
    } catch (err) {
      console.error("Error refreshing orders:", err);
    }
  };

  const handleStageChange = async (newStage, isCompleted = false) => {
    if (!selectedOrder) return;
    try {
      const updateData = { current_stage: newStage };
      if (isCompleted || newStage === 'Completed') {
        updateData.status = 'Completed';
        updateData.current_stage = 'Completed';
      }

      const res = await axios.patch(`${API_URL}/orders/${selectedOrder.id}/`, updateData);
      
      // Auto add system comment
      await axios.post(`${API_URL}/comments/`, {
        order: selectedOrder.id,
        stage: newStage,
        comment: `Order transitioned to stage: ${newStage}`,
        author: 'System'
      });

      // Refresh data
      fetchOrders(selectedOrder.id);
      
      // Also refresh active circuits if changed to complete
      if (updateData.status === 'Completed') {
        const circuitsRes = await axios.get(`${API_URL}/circuits/`);
        setActiveCircuits(circuitsRes.data.filter(c => c.status === 'Active'));
      }
    } catch (err) {
      console.error("Error changing stage:", err);
      alert("Failed to transition order stage.");
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !newComment.trim()) return;

    try {
      await axios.post(`${API_URL}/comments/`, {
        order: selectedOrder.id,
        stage: selectedOrder.current_stage,
        comment: newComment,
        author: authorName
      });
      setNewComment('');
      fetchOrders(selectedOrder.id);
    } catch (err) {
      console.error("Error posting comment:", err);
      alert("Failed to post comment.");
    }
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setSubmittingOrder(true);
    try {
      if (newOrderType === 'New') {
        // Create Circuit with status "Under Construction"
        // This will trigger signal to create CircuitOrder automatically
        const payload = {
          ...newCircuitData,
          status: 'Under Construction'
        };
        const circuitRes = await axios.post(`${API_URL}/circuits/`, payload);
        
        // Wait a small bit and fetch orders to find the newly created order
        setTimeout(async () => {
          await fetchOrders();
          setIsModalOpen(false);
          // reset form
          setNewCircuitData({
            circuit_id: '',
            type: 'MPLS',
            vendor: '',
            bandwidth_mbps: '',
            endpoint_a: '',
            endpoint_b: '',
            install_date: '',
            financials: {
              base_cost: '',
              tax_percentage: '0.00',
              other_cost: '0.00',
              currency: 'USD',
              billing_period: 'Monthly'
            }
          });
        }, 1000);
      } else {
        // Cease Circuit Order
        if (!ceaseCircuitId) {
          alert("Please select a circuit to cease");
          setSubmittingOrder(false);
          return;
        }

        // Patch circuit status to "Ceased", signal creates Order
        await axios.patch(`${API_URL}/circuits/${ceaseCircuitId}/`, {
          status: 'Ceased'
        });

        setTimeout(async () => {
          await fetchOrders();
          // Update active circuit list
          const circuitsRes = await axios.get(`${API_URL}/circuits/`);
          setActiveCircuits(circuitsRes.data.filter(c => c.status === 'Active'));
          setIsModalOpen(false);
          setCeaseCircuitId('');
        }, 1000);
      }
    } catch (err) {
      console.error("Error creating order:", err);
      alert("Failed to create order. Please check inputs.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  // Filtering Logic
  const filteredOrders = orders.filter(o => {
    const matchesSearch = o.circuit_details?.circuit_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          o.circuit_details?.vendor_details?.name?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesType = filterType === 'All' || 
                        (filterType === 'New' && o.order_type === 'New') || 
                        (filterType === 'Cease' && o.order_type === 'Cease');
                        
    const matchesStatus = filterStatus === 'All' || 
                          (filterStatus === 'In Progress' && o.status === 'In Progress') || 
                          (filterStatus === 'Completed' && o.status === 'Completed');

    return matchesSearch && matchesType && matchesStatus;
  });

  const getStagesList = (type) => {
    return type === 'New' ? NEW_CIRCUIT_STAGES : CEASE_STAGES;
  };

  const getStageIndex = (stages, current) => {
    return stages.findIndex(s => s.id === current);
  };

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900 font-sans relative overflow-hidden">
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
          <Link to="/orders" className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg font-semibold">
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
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10">
          <div>
            <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
              <ClipboardList className="text-blue-600" size={24} />
              Order Tracking & Provisioning
            </h2>
            <p className="text-sm text-gray-500 mt-1">Track and manage stages of new and ceased circuit requests</p>
          </div>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-all shadow-sm active:scale-95"
          >
            <Plus size={18} />
            <span>Create Order</span>
          </button>
        </header>

        {loading ? (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-500 mt-3 font-medium">Loading orders & timeline details...</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            {/* Left Pane - List of Orders */}
            <div className="w-[380px] border-r border-gray-200 bg-white flex flex-col h-full">
              {/* Search & Filters in Left Pane */}
              <div className="p-4 border-b border-gray-100 space-y-3 bg-gray-50/50">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                  <input
                    type="text"
                    placeholder="Search by ID or Vendor..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  />
                </div>
                
                <div className="flex gap-1.5 flex-wrap">
                  <span className="text-[10px] uppercase font-bold text-gray-400 w-full mb-0.5">Order Type</span>
                  {['All', 'New', 'Cease'].map(type => (
                    <button
                      key={type}
                      onClick={() => setFilterType(type)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                        filterType === type 
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {type === 'All' ? 'All Types' : type === 'New' ? 'New Circuits' : 'Ceases'}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] uppercase font-bold text-gray-400 w-full mb-0.5">Order Status</span>
                  {['All', 'In Progress', 'Completed'].map(status => (
                    <button
                      key={status}
                      onClick={() => setFilterStatus(status)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                        filterStatus === status 
                          ? 'bg-gray-800 text-white border-gray-800 shadow-sm' 
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {status === 'All' ? 'All Status' : status}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable List */}
              <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                {filteredOrders.length === 0 ? (
                  <div className="p-8 text-center text-gray-400 italic">
                    No orders matching the selected criteria.
                  </div>
                ) : (
                  filteredOrders.map(order => {
                    const isSelected = selectedOrder && selectedOrder.id === order.id;
                    const circuit = order.circuit_details || {};
                    return (
                      <div
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className={`p-4 cursor-pointer transition-all hover:bg-blue-50/40 relative ${
                          isSelected ? 'bg-blue-50/70 border-l-4 border-blue-600' : ''
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${
                            order.order_type === 'New' 
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' 
                              : 'bg-orange-50 text-orange-700 border border-orange-100'
                          }`}>
                            {order.order_type === 'New' ? 'New Circuit' : 'Cease'}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${getStatusStyle(order.status)}`}>
                            {order.status}
                          </span>
                        </div>
                        
                        <h4 className="font-bold text-gray-800 text-sm tracking-tight">{circuit.circuit_id}</h4>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                          <span className="font-medium text-gray-700">{circuit.vendor_details?.name}</span>
                          <span>•</span>
                          <span>{circuit.type}</span>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="text-[11px] text-gray-400 flex items-center gap-1">
                            <Clock size={11} />
                            <span>Updated {new Date(order.updated_at).toLocaleDateString()}</span>
                          </div>
                          <span className="text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 truncate max-w-[150px]">
                            {order.current_stage}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Pane - Detail View */}
            <div className="flex-1 bg-gray-50 flex flex-col h-full overflow-y-auto p-8 space-y-6">
              {selectedOrder ? (
                <>
                  {/* Summary Card */}
                  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className={`px-2.5 py-0.5 rounded text-xs font-bold tracking-wider uppercase ${
                          selectedOrder.order_type === 'New' 
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' 
                            : 'bg-orange-50 text-orange-700 border border-orange-100'
                        }`}>
                          {selectedOrder.order_type === 'New' ? 'New Circuit Order' : 'Cease Order'}
                        </span>
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${getStatusStyle(selectedOrder.status)}`}>
                          {selectedOrder.status}
                        </span>
                      </div>
                      
                      <h3 className="text-2xl font-bold text-gray-900 mt-2">{selectedOrder.circuit_details?.circuit_id}</h3>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 mt-4 text-sm text-gray-500">
                        <div>Vendor: <span className="font-semibold text-gray-700">{selectedOrder.circuit_details?.vendor_details?.name}</span></div>
                        <div>Type: <span className="font-semibold text-gray-700">{selectedOrder.circuit_details?.type}</span></div>
                        <div>Bandwidth: <span className="font-semibold text-gray-700">{selectedOrder.circuit_details?.bandwidth_mbps} Mbps</span></div>
                        <div>A-End: <span className="font-semibold text-gray-700">{selectedOrder.circuit_details?.endpoint_a_details?.location_details?.city}</span></div>
                      </div>
                    </div>

                    <div className="border-t md:border-t-0 md:border-l border-gray-100 pt-4 md:pt-0 md:pl-6 flex flex-col justify-center min-w-[200px]">
                      <div className="text-xs text-gray-400 uppercase font-bold">Current Stage</div>
                      <div className="text-lg font-bold text-blue-600 mt-0.5">{selectedOrder.current_stage}</div>
                      <div className="text-xs text-gray-400 mt-2">Started on {new Date(selectedOrder.created_at).toLocaleDateString()}</div>
                    </div>
                  </div>

                  {/* Stage Progress Timeline */}
                  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                    <h4 className="font-bold text-gray-800 mb-6 flex items-center gap-2">
                      <FileText size={18} className="text-blue-500"/>
                      Order Progression Timeline
                    </h4>

                    {/* Stepper list */}
                    <div className="relative">
                      {/* Vertical line connecting steps */}
                      <div className="absolute left-6 top-4 bottom-4 w-0.5 bg-gray-100 z-0"></div>

                      <div className="space-y-6 relative z-10">
                        {getStagesList(selectedOrder.order_type).map((stage, idx) => {
                          const stages = getStagesList(selectedOrder.order_type);
                          const currentIdx = getStageIndex(stages, selectedOrder.current_stage);
                          const isCompleted = idx < currentIdx || selectedOrder.status === 'Completed';
                          const isCurrent = idx === currentIdx && selectedOrder.status !== 'Completed';
                          const isFuture = idx > currentIdx && selectedOrder.status !== 'Completed';

                          return (
                            <div key={stage.id} className="flex gap-4 items-start group">
                              {/* Step indicator circle */}
                              <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 font-bold border-2 transition-all ${
                                isCompleted 
                                  ? 'bg-green-500 border-green-500 text-white shadow-sm'
                                  : isCurrent
                                    ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100 ring-4 ring-blue-50 animate-pulse'
                                    : 'bg-white border-gray-200 text-gray-400 group-hover:border-gray-300'
                              }`}>
                                {isCompleted ? <Check size={18} /> : <span>{idx + 1}</span>}
                              </div>

                              {/* Step details */}
                              <div className="flex-1 pt-1.5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <h5 className={`font-bold text-sm ${
                                    isCompleted ? 'text-green-600' : isCurrent ? 'text-blue-600' : 'text-gray-600'
                                  }`}>
                                    {stage.label}
                                  </h5>

                                  {/* Action Buttons for active step */}
                                  {isCurrent && selectedOrder.status === 'In Progress' && (
                                    <div className="flex items-center gap-2">
                                      {idx > 0 && (
                                        <button
                                          onClick={() => handleStageChange(stages[idx - 1].id)}
                                          className="text-xs bg-gray-100 text-gray-700 hover:bg-gray-200 font-semibold px-2.5 py-1 rounded transition-colors"
                                        >
                                          Go Back
                                        </button>
                                      )}
                                      <button
                                        onClick={() => {
                                          const nextStage = idx === stages.length - 1 ? 'Completed' : stages[idx + 1].id;
                                          handleStageChange(nextStage);
                                        }}
                                        className="text-xs bg-blue-600 text-white hover:bg-blue-700 font-semibold px-3 py-1 rounded shadow-sm hover:shadow transition-all"
                                      >
                                        {idx === stages.length - 2 ? 'Complete Order' : 'Next Stage'}
                                      </button>
                                    </div>
                                  )}
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">{stage.desc}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Supplier Comments & Updates Section */}
                  <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                    <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                      <MessageSquare size={18} className="text-blue-500"/>
                      Supplier Updates & Process Comments
                    </h4>

                    {/* Comment Feed */}
                    <div className="space-y-4 max-h-[300px] overflow-y-auto mb-6 pr-2">
                      {!selectedOrder.comments || selectedOrder.comments.length === 0 ? (
                        <div className="text-center py-6 text-gray-400 italic text-sm">
                          No updates recorded for this order yet.
                        </div>
                      ) : (
                        selectedOrder.comments.map(c => (
                          <div key={c.id} className="bg-gray-50 rounded-lg p-4 border border-gray-100 flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center font-bold text-xs flex-shrink-0">
                              {c.author.substring(0, 2).toUpperCase()}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
                                <span className="font-semibold text-gray-700">{c.author}</span>
                                <span>{new Date(c.created_at).toLocaleString()}</span>
                              </div>
                              <p className="text-sm text-gray-700">{c.comment}</p>
                              <div className="mt-2 text-[10px] font-bold text-blue-500 uppercase tracking-wider">
                                At Stage: {c.stage}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add Comment Form */}
                    <form onSubmit={handleAddComment} className="border-t border-gray-100 pt-4">
                      <div className="flex flex-col sm:flex-row gap-3">
                        <div className="w-full sm:w-1/4">
                          <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">Author</label>
                          <input
                            type="text"
                            value={authorName}
                            onChange={(e) => setAuthorName(e.target.value)}
                            required
                            placeholder="Your Name"
                            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-gray-50 focus:ring-1 focus:ring-blue-500"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase">New Update Comment</label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newComment}
                              onChange={(e) => setNewComment(e.target.value)}
                              placeholder="Type supplier updates, delivery dates, or notes..."
                              className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:ring-1 focus:ring-blue-500 focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={!newComment.trim()}
                              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 text-white p-2 px-4 rounded-lg flex items-center justify-center transition-colors active:scale-95"
                            >
                              <Send size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </form>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-12 bg-white rounded-xl border border-gray-200 border-dashed">
                  <ClipboardList className="text-gray-300 mb-4" size={48} />
                  <h3 className="text-lg font-bold text-gray-700">No Order Selected</h3>
                  <p className="text-gray-500 text-sm mt-1 max-w-sm">Select an order from the list on the left to track its provisioning status, timeline stages, and view supplier updates.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Create Order Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl border border-gray-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <header className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Plus className="text-blue-600" size={18} />
                Create New Order
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg">
                <X size={20} />
              </button>
            </header>

            <form onSubmit={handleCreateOrder} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Select Type */}
              <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100 flex gap-4">
                <label className="flex-1 flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-lg cursor-pointer hover:border-blue-300 transition-all">
                  <input
                    type="radio"
                    name="orderType"
                    checked={newOrderType === 'New'}
                    onChange={() => setNewOrderType('New')}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="font-bold text-sm text-gray-800">New Circuit Order</div>
                    <div className="text-xs text-gray-500 mt-0.5">Track stages for installing a new circuit</div>
                  </div>
                </label>
                
                <label className="flex-1 flex items-center gap-2.5 p-3 bg-white border border-gray-200 rounded-lg cursor-pointer hover:border-blue-300 transition-all">
                  <input
                    type="radio"
                    name="orderType"
                    checked={newOrderType === 'Cease'}
                    onChange={() => setNewOrderType('Cease')}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <div>
                    <div className="font-bold text-sm text-gray-800">Cease Circuit Order</div>
                    <div className="text-xs text-gray-500 mt-0.5">Track process of terminating an active circuit</div>
                  </div>
                </label>
              </div>

              {newOrderType === 'New' ? (
                <>
                  {/* New Circuit Fields */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-sm text-gray-700 border-b border-gray-100 pb-1 flex items-center gap-2">
                      <Server size={16} className="text-blue-500" />
                      1. Circuit Details
                    </h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Circuit ID *</label>
                        <input
                          type="text"
                          required
                          value={newCircuitData.circuit_id}
                          onChange={e => setNewCircuitData({...newCircuitData, circuit_id: e.target.value})}
                          placeholder="e.g. C-MPL-8821"
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Circuit Type</label>
                        <select
                          value={newCircuitData.type}
                          onChange={e => setNewCircuitData({...newCircuitData, type: e.target.value})}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        >
                          <option>MPLS</option>
                          <option>Internet</option>
                          <option>SDWAN</option>
                          <option>Point-to-Point</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Bandwidth (Mbps) *</label>
                        <input
                          type="number"
                          required
                          value={newCircuitData.bandwidth_mbps}
                          onChange={e => setNewCircuitData({...newCircuitData, bandwidth_mbps: e.target.value})}
                          placeholder="e.g. 100"
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Install Target Date</label>
                        <input
                          type="date"
                          value={newCircuitData.install_date}
                          onChange={e => setNewCircuitData({...newCircuitData, install_date: e.target.value})}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Primary Vendor *</label>
                        <select
                          required
                          value={newCircuitData.vendor}
                          onChange={e => setNewCircuitData({...newCircuitData, vendor: e.target.value})}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        >
                          <option value="">Select Vendor</option>
                          {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">A-End Site *</label>
                        <select
                          required
                          value={newCircuitData.endpoint_a}
                          onChange={e => setNewCircuitData({...newCircuitData, endpoint_a: e.target.value})}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        >
                          <option value="">Select Site</option>
                          {sites.map(s => <option key={s.id} value={s.id}>{s.name || s.address} ({s.location_details?.city})</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">B-End Site *</label>
                        <select
                          required
                          value={newCircuitData.endpoint_b}
                          onChange={e => setNewCircuitData({...newCircuitData, endpoint_b: e.target.value})}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        >
                          <option value="">Select Site</option>
                          {sites.map(s => <option key={s.id} value={s.id}>{s.name || s.address} ({s.location_details?.city})</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Financial Fields */}
                  <div className="space-y-4">
                    <h4 className="font-bold text-sm text-gray-700 border-b border-gray-100 pb-1 flex items-center gap-2">
                      <Shield size={16} className="text-blue-500" />
                      2. Financial Details
                    </h4>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Base Cost *</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          value={newCircuitData.financials.base_cost}
                          onChange={e => setNewCircuitData({
                            ...newCircuitData, 
                            financials: { ...newCircuitData.financials, base_cost: e.target.value }
                          })}
                          placeholder="e.g. 1500.00"
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Currency</label>
                        <select
                          value={newCircuitData.financials.currency}
                          onChange={e => setNewCircuitData({
                            ...newCircuitData, 
                            financials: { ...newCircuitData.financials, currency: e.target.value }
                          })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        >
                          <option>USD</option>
                          <option>EUR</option>
                          <option>GBP</option>
                          <option>INR</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Billing Period</label>
                        <select
                          value={newCircuitData.financials.billing_period}
                          onChange={e => setNewCircuitData({
                            ...newCircuitData, 
                            financials: { ...newCircuitData.financials, billing_period: e.target.value }
                          })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                        >
                          <option>Monthly</option>
                          <option>Quarterly</option>
                          <option>Yearly</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Cease Circuit Fields */
                <div className="space-y-4">
                  <h4 className="font-bold text-sm text-gray-700 border-b border-gray-100 pb-1 flex items-center gap-2">
                    <Server size={16} className="text-blue-500" />
                    Terminate Active Circuit
                  </h4>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Select Circuit to Cease *</label>
                    <select
                      required
                      value={ceaseCircuitId}
                      onChange={e => setCeaseCircuitId(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                    >
                      <option value="">Select Active Circuit</option>
                      {activeCircuits.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.circuit_id} - {c.vendor_details?.name} ({c.type}, {c.bandwidth_mbps} Mbps)
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                      <AlertCircle size={12} className="text-orange-500" />
                      Terminating a circuit starts the cease stage process and will notify the vendor.
                    </p>
                  </div>
                </div>
              )}

              <footer className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 font-semibold rounded-lg text-sm hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-all shadow-sm flex items-center gap-2"
                >
                  {submittingOrder ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>Creating...</span>
                    </>
                  ) : (
                    <span>Create Order</span>
                  )}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
