import React, { useState, useEffect } from 'react';
import { 
  Network, Server, Globe, Search, Plus, X, Shield, 
  ArrowRight, MessageSquare, Clock, ArrowLeft, Check, 
  AlertCircle, Receipt, FileText, Send, DollarSign, 
  FileSpreadsheet, CheckCircle2, AlertTriangle, Calendar, RefreshCw, ClipboardList
} from 'lucide-react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const API_URL = 'http://localhost:8000/api/inventory';

const INVOICE_STATUSES = ['In Review', 'Approved', 'Rejected', 'Paid'];

const getStatusBadgeStyle = (status) => {
  switch (status) {
    case 'Paid':
      return 'bg-green-100 text-green-800 border border-green-200';
    case 'Approved':
      return 'bg-teal-100 text-teal-800 border border-teal-200';
    case 'In Review':
      return 'bg-blue-100 text-blue-800 border border-blue-200';
    case 'Rejected':
      return 'bg-red-100 text-red-800 border border-red-200';
    case 'Invoice Awaiting':
      return 'bg-amber-100 text-amber-800 border border-amber-200 border-dashed';
    default:
      return 'bg-gray-100 text-gray-800 border border-gray-200';
  }
};

const formatCost = (cost) => {
  return `$${parseFloat(cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function InvoiceDashboard() {
  const [invoices, setInvoices] = useState([]);
  const [billingAccounts, setBillingAccounts] = useState([]);
  const [circuits, setCircuits] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Sub-tabs: 'queue' (Audit Queue) or 'matrix' (Billing Account Matrix)
  const [activeSubTab, setActiveSubTab] = useState('queue');

  // Search & Filter state for Invoices list
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [discrepancyFilter, setDiscrepancyFilter] = useState('All'); // 'All', 'Yes', 'No'

  // Matrix Filter state
  const [matrixVendorFilter, setMatrixVendorFilter] = useState('All');
  const [selectedMonths, setSelectedMonths] = useState(['2026-05', '2026-06', '2026-07']);

  // Modals state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  // New Invoice Form state
  const [newInvoiceData, setNewInvoiceData] = useState({
    invoice_number: '',
    billing_account: '',
    billing_period: '2026-07',
    issue_date: new Date().toISOString().split('T')[0],
    due_date: '',
    items: []
  });
  const [uploadFile, setUploadFile] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const [submittingInvoice, setSubmittingInvoice] = useState(false);

  // New Billing Account Form state
  const [newAccountData, setNewAccountData] = useState({
    account_number: '',
    vendor: '',
    billing_cycle: 'Monthly',
    currency: 'USD'
  });
  const [submittingAccount, setSubmittingAccount] = useState(false);

  // Reviewer Comment state
  const [reviewerComment, setReviewerComment] = useState('');

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [invoicesRes, accountsRes, circuitsRes, vendorsRes] = await Promise.all([
        axios.get(`${API_URL}/invoices/`),
        axios.get(`${API_URL}/billing-accounts/`),
        axios.get(`${API_URL}/circuits/`),
        axios.get(`${API_URL}/vendors/`)
      ]);
      setInvoices(invoicesRes.data);
      setBillingAccounts(accountsRes.data);
      setCircuits(circuitsRes.data);
      setVendors(vendorsRes.data);

      if (invoicesRes.data.length > 0) {
        setSelectedInvoice(invoicesRes.data[0]);
        setReviewerComment(invoicesRes.data[0].reviewer_comment || '');
      }
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async (selectId = null) => {
    try {
      const res = await axios.get(`${API_URL}/invoices/`);
      setInvoices(res.data);
      if (selectId) {
        const updated = res.data.find(i => i.id === selectId);
        if (updated) {
          setSelectedInvoice(updated);
          setReviewerComment(updated.reviewer_comment || '');
        }
      } else if (selectedInvoice) {
        const updated = res.data.find(i => i.id === selectedInvoice.id);
        if (updated) {
          setSelectedInvoice(updated);
          setReviewerComment(updated.reviewer_comment || '');
        }
      }
    } catch (err) {
      console.error("Error refreshing invoices:", err);
    }
  };

  const handleAuditAction = async (status) => {
    if (!selectedInvoice) return;
    try {
      const res = await axios.patch(`${API_URL}/invoices/${selectedInvoice.id}/`, {
        status: status,
        reviewer_comment: reviewerComment
      });
      fetchInvoices(selectedInvoice.id);
    } catch (err) {
      console.error("Error updating invoice status:", err);
      alert("Failed to update invoice.");
    }
  };

  const handleSaveComment = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await axios.patch(`${API_URL}/invoices/${selectedInvoice.id}/`, {
        reviewer_comment: reviewerComment
      });
      fetchInvoices(selectedInvoice.id);
      alert("Comment saved successfully.");
    } catch (err) {
      console.error("Error saving comment:", err);
      alert("Failed to save comment.");
    }
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setSubmittingAccount(true);
    try {
      const res = await axios.post(`${API_URL}/billing-accounts/`, newAccountData);
      setBillingAccounts([...billingAccounts, res.data]);
      setIsAccountModalOpen(false);
      setNewAccountData({ account_number: '', vendor: '', billing_cycle: 'Monthly', currency: 'USD' });
    } catch (err) {
      console.error("Error creating billing account:", err);
      alert("Failed to create billing account.");
    } finally {
      setSubmittingAccount(false);
    }
  };

  // Simulation parser for file uploads
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setUploadFile(file);
    if (!file || !newInvoiceData.billing_account) return;

    setIsParsing(true);
    // Simulate OCR / PDF parsing delay
    setTimeout(() => {
      // Find circuits for the selected billing account
      const baCircuits = circuits.filter(c => c.billing_account === parseInt(newInvoiceData.billing_account));
      
      if (baCircuits.length === 0) {
        alert("No circuits mapped to this billing account. Please map circuits first.");
        setIsParsing(false);
        return;
      }

      // Generate invoice item lines
      const items = baCircuits.map((c, index) => {
        const expected = c.financials?.total_cost || 1000.00;
        // Introduce a mock discrepancy on the first item if multiple exist, for visual testing
        const shouldDiscrepancy = index === 0 && Math.random() > 0.3;
        const billed = shouldDiscrepancy ? parseFloat(expected) + 150.00 : expected;
        return {
          circuit: c.id,
          circuit_id: c.circuit_id, // display helper
          billed_amount: billed.toFixed(2),
          expected_amount: expected
        };
      });

      setNewInvoiceData(prev => ({
        ...prev,
        items: items
      }));
      setIsParsing(false);
    }, 1500);
  };

  const handleItemBilledChange = (index, value) => {
    const updatedItems = [...newInvoiceData.items];
    updatedItems[index].billed_amount = value;
    setNewInvoiceData({
      ...newInvoiceData,
      items: updatedItems
    });
  };

  const handleAutofillItems = () => {
    if (!newInvoiceData.billing_account) {
      alert("Please select a billing account first");
      return;
    }
    const baCircuits = circuits.filter(c => c.billing_account === parseInt(newInvoiceData.billing_account));
    const items = baCircuits.map(c => {
      const expected = c.financials?.total_cost || 1000.00;
      return {
        circuit: c.id,
        circuit_id: c.circuit_id,
        billed_amount: parseFloat(expected).toFixed(2),
        expected_amount: expected
      };
    });
    setNewInvoiceData({
      ...newInvoiceData,
      items: items
    });
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    if (newInvoiceData.items.length === 0) {
      alert("Please add at least one line item to the invoice.");
      return;
    }
    setSubmittingInvoice(true);

    try {
      const totalAmount = newInvoiceData.items.reduce((sum, item) => sum + parseFloat(item.billed_amount || 0), 0);
      
      const payload = {
        invoice_number: newInvoiceData.invoice_number,
        billing_account: parseInt(newInvoiceData.billing_account),
        billing_period: newInvoiceData.billing_period,
        issue_date: newInvoiceData.issue_date,
        due_date: newInvoiceData.due_date || null,
        total_amount: totalAmount,
        status: 'In Review',
        items: newInvoiceData.items.map(item => ({
          circuit: item.circuit,
          billed_amount: parseFloat(item.billed_amount)
        }))
      };

      const res = await axios.post(`${API_URL}/invoices/`, payload);
      await fetchInvoices(res.data.id);
      setIsUploadModalOpen(false);
      // Reset form
      setNewInvoiceData({
        invoice_number: '',
        billing_account: '',
        billing_period: '2026-07',
        issue_date: new Date().toISOString().split('T')[0],
        due_date: '',
        items: []
      });
      setUploadFile(null);
    } catch (err) {
      console.error("Error saving invoice:", err);
      alert("Failed to submit invoice. Ensure invoice number is unique.");
    } finally {
      setSubmittingInvoice(false);
    }
  };

  // Filters for invoices
  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = inv.invoice_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          inv.billing_account_details?.account_number?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'All' || inv.status === statusFilter;
    const matchesDiscrepancy = discrepancyFilter === 'All' ||
                               (discrepancyFilter === 'Yes' && inv.discrepancy_found) ||
                               (discrepancyFilter === 'No' && !inv.discrepancy_found);

    return matchesSearch && matchesStatus && matchesDiscrepancy;
  });

  // Matrix generation logic
  // For each month and billing account, check if an invoice exists.
  const getMatrixStatus = (account, month) => {
    const inv = invoices.find(i => i.billing_account === account.id && i.billing_period === month);
    if (inv) {
      return inv.status; // Paid, Approved, Rejected, In Review
    }
    return 'Invoice Awaiting';
  };

  const getMatrixInvoiceId = (account, month) => {
    const inv = invoices.find(i => i.billing_account === account.id && i.billing_period === month);
    return inv ? inv.id : null;
  };

  const filteredAccountsForMatrix = billingAccounts.filter(acc => {
    return matrixVendorFilter === 'All' || acc.vendor === parseInt(matrixVendorFilter);
  });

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
          <Link to="/orders" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium">
            <ClipboardList size={20} />
            <span>Order Track</span>
          </Link>
          <Link to="/invoices" className="flex items-center gap-3 px-4 py-3 bg-blue-50 text-blue-700 rounded-lg font-semibold">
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
              <Receipt className="text-blue-600" size={24} />
              Invoice Processing & Auditing
            </h2>
            <p className="text-sm text-gray-500 mt-1">Audit circuit billing discrepancies and review historical account billing cycles</p>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setIsAccountModalOpen(true)}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold px-4 py-2.5 rounded-lg text-sm transition-all"
            >
              Add Billing Account
            </button>
            <button 
              onClick={() => setIsUploadModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2.5 rounded-lg flex items-center gap-2 transition-all shadow-sm active:scale-95 text-sm"
            >
              <Plus size={18} />
              <span>Upload Invoice</span>
            </button>
          </div>
        </header>

        {/* Sub-tabs Nav */}
        <div className="bg-white border-b border-gray-200 px-8 flex gap-6">
          <button 
            onClick={() => setActiveSubTab('queue')}
            className={`py-3 font-semibold text-sm border-b-2 transition-all ${
              activeSubTab === 'queue' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Invoice Audit Queue
          </button>
          <button 
            onClick={() => setActiveSubTab('matrix')}
            className={`py-3 font-semibold text-sm border-b-2 transition-all ${
              activeSubTab === 'matrix' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Billing Account History Matrix
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-500 mt-3 font-medium">Loading invoices & accounts history...</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden flex">
            {activeSubTab === 'queue' ? (
              // DUAL PANE AUDIT QUEUE
              <>
                {/* Left Pane - Invoices List */}
                <div className="w-[380px] border-r border-gray-200 bg-white flex flex-col h-full">
                  <div className="p-4 border-b border-gray-100 space-y-3 bg-gray-50/50">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                      <input
                        type="text"
                        placeholder="Search by Invoice or Account..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      />
                    </div>
                    
                    <div className="flex gap-1.5 flex-wrap">
                      <span className="text-[10px] uppercase font-bold text-gray-400 w-full mb-0.5">Status</span>
                      {['All', 'In Review', 'Approved', 'Rejected', 'Paid'].map(status => (
                        <button
                          key={status}
                          onClick={() => setStatusFilter(status)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                            statusFilter === status 
                              ? 'bg-blue-600 text-white border-blue-600' 
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-1.5 flex-wrap pt-1">
                      <span className="text-[10px] uppercase font-bold text-gray-400 w-full mb-0.5">Discrepancies</span>
                      {['All', 'Yes', 'No'].map(val => (
                        <button
                          key={val}
                          onClick={() => setDiscrepancyFilter(val)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                            discrepancyFilter === val 
                              ? 'bg-gray-800 text-white border-gray-800' 
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {val === 'All' ? 'All' : val === 'Yes' ? 'Has Warnings' : 'Clean'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Invoice Scrollable List */}
                  <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
                    {filteredInvoices.length === 0 ? (
                      <div className="p-8 text-center text-gray-400 italic">No invoices found.</div>
                    ) : (
                      filteredInvoices.map(inv => {
                        const isSelected = selectedInvoice && selectedInvoice.id === inv.id;
                        return (
                          <div
                            key={inv.id}
                            onClick={() => {
                              setSelectedInvoice(inv);
                              setReviewerComment(inv.reviewer_comment || '');
                            }}
                            className={`p-4 cursor-pointer transition-all hover:bg-blue-50/40 relative ${
                              isSelected ? 'bg-blue-50/70 border-l-4 border-blue-600' : ''
                            }`}
                          >
                            <div className="flex justify-between items-start mb-1.5">
                              <h4 className="font-bold text-gray-800 text-sm">{inv.invoice_number}</h4>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${getStatusBadgeStyle(inv.status)}`}>
                                {inv.status}
                              </span>
                            </div>

                            <div className="text-xs text-gray-500 flex justify-between items-center">
                              <span>Account: {inv.billing_account_details?.account_number}</span>
                              <span className="font-semibold text-gray-700">{formatCost(inv.total_amount)}</span>
                            </div>

                            <div className="mt-2.5 flex items-center justify-between">
                              <span className="text-[11px] font-bold bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                                Period: {inv.billing_period}
                              </span>
                              
                              {inv.discrepancy_found && (
                                <span className="flex items-center gap-1 text-[10px] text-red-600 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider animate-pulse">
                                  <AlertTriangle size={11} /> Discrepancy
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Pane - Invoice Audit Detail */}
                <div className="flex-1 bg-gray-50 flex flex-col h-full overflow-y-auto p-8 space-y-6">
                  {selectedInvoice ? (
                    <>
                      {/* Summary Section */}
                      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
                          <div>
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-100 uppercase tracking-wider">
                                Invoice Audit
                              </span>
                              <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${getStatusBadgeStyle(selectedInvoice.status)}`}>
                                {selectedInvoice.status}
                              </span>
                            </div>
                            <h3 className="text-2xl font-bold text-gray-900 mt-1.5">{selectedInvoice.invoice_number}</h3>
                          </div>
                          <div className="flex items-center gap-2">
                            {selectedInvoice.status !== 'Approved' && selectedInvoice.status !== 'Paid' && (
                              <button
                                onClick={() => handleAuditAction('Approved')}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg text-xs shadow-sm transition-all flex items-center gap-1.5"
                              >
                                <CheckCircle2 size={14} /> Approve Invoice
                              </button>
                            )}
                            {selectedInvoice.status !== 'Rejected' && (
                              <button
                                onClick={() => handleAuditAction('Rejected')}
                                className="bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2 rounded-lg text-xs shadow-sm transition-all flex items-center gap-1.5"
                              >
                                <AlertTriangle size={14} /> Reject Invoice
                              </button>
                            )}
                            {selectedInvoice.status !== 'Paid' && (
                              <button
                                onClick={() => handleAuditAction('Paid')}
                                className="bg-gray-800 hover:bg-gray-900 text-white font-semibold px-4 py-2 rounded-lg text-xs shadow-sm transition-all flex items-center gap-1.5"
                              >
                                <DollarSign size={14} /> Mark as Paid
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 text-sm">
                          <div>
                            <span className="text-xs text-gray-400 uppercase font-bold block">Billing Account</span>
                            <span className="font-semibold text-gray-800 mt-0.5 block">{selectedInvoice.billing_account_details?.account_number}</span>
                            <span className="text-xs text-gray-500">{selectedInvoice.billing_account_details?.vendor_name}</span>
                          </div>
                          <div>
                            <span className="text-xs text-gray-400 uppercase font-bold block">Billing Period</span>
                            <span className="font-semibold text-gray-800 mt-0.5 block">{selectedInvoice.billing_period}</span>
                            <span className="text-xs text-gray-500">Cycle: {selectedInvoice.billing_account_details?.billing_cycle}</span>
                          </div>
                          <div>
                            <span className="text-xs text-gray-400 uppercase font-bold block">Billed Amount</span>
                            <span className="text-lg font-bold text-gray-900 mt-0.5 block">{formatCost(selectedInvoice.total_amount)}</span>
                          </div>
                          <div>
                            <span className="text-xs text-gray-400 uppercase font-bold block">Invoice Dates</span>
                            <span className="font-semibold text-gray-700 mt-0.5 block text-xs">Issued: {selectedInvoice.issue_date}</span>
                            <span className="font-semibold text-red-600 mt-0.5 block text-xs">Due: {selectedInvoice.due_date || 'N/A'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Discrepancy warning banner */}
                      {selectedInvoice.discrepancy_found && (
                        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3 text-red-800 animate-pulse">
                          <AlertTriangle className="text-red-600 flex-shrink-0" size={20} />
                          <div>
                            <h5 className="font-bold text-sm">Billing Discrepancies Detected</h5>
                            <p className="text-xs mt-0.5 text-red-700">One or more circuit line items do not match the expected rates configured in the inventory. Review highlighted lines below.</p>
                          </div>
                        </div>
                      )}

                      {/* Invoice Item Lines Table */}
                      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                        <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                          <FileText size={18} className="text-blue-500"/> Line Items Auditor
                        </h4>

                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-400 bg-gray-50/50">
                                <th className="py-3 px-4">Circuit ID & Details</th>
                                <th className="py-3 px-4">Billed Cost</th>
                                <th className="py-3 px-4">Expected Cost</th>
                                <th className="py-3 px-4">Difference</th>
                                <th className="py-3 px-4 text-right">Audit Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {selectedInvoice.items?.map((item) => {
                                const circuit = item.circuit_details || {};
                                const diff = parseFloat(item.billed_amount) - parseFloat(item.expected_amount);
                                return (
                                  <tr 
                                    key={item.id} 
                                    className={`transition-colors ${
                                      item.discrepancy_found ? 'bg-red-50/30 hover:bg-red-50/50' : 'hover:bg-gray-50/40'
                                    }`}
                                  >
                                    <td className="py-3.5 px-4">
                                      <div className={`font-bold text-sm ${item.discrepancy_found ? 'text-red-700' : 'text-gray-900'}`}>
                                        {circuit.circuit_id}
                                      </div>
                                      <div className="text-xs text-gray-500 mt-0.5">
                                        {circuit.type} • {circuit.bandwidth_mbps} Mbps • Endpoints: {circuit.endpoint_a_details?.location_details?.city} to {circuit.endpoint_b_details?.location_details?.city}
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 font-semibold text-gray-800">
                                      {formatCost(item.billed_amount)}
                                    </td>
                                    <td className="py-3.5 px-4 text-gray-500 font-medium">
                                      {formatCost(item.expected_amount)}
                                    </td>
                                    <td className={`py-3.5 px-4 font-bold ${diff !== 0 ? (diff > 0 ? 'text-red-600' : 'text-green-600') : 'text-gray-400'}`}>
                                      {diff !== 0 ? `${diff > 0 ? '+' : ''}${formatCost(diff)}` : '$0.00'}
                                    </td>
                                    <td className="py-3.5 px-4 text-right">
                                      {item.discrepancy_found ? (
                                        <div className="inline-flex flex-col items-end">
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200 uppercase">
                                            Variance
                                          </span>
                                          <span className="text-[10px] text-red-500 mt-1 max-w-[200px] truncate" title={item.discrepancy_reason}>
                                            {item.discrepancy_reason}
                                          </span>
                                        </div>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-green-100 text-green-700 border border-green-200 uppercase">
                                          Match
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Reviewer Comments & Audit Notes */}
                      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                        <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                          <MessageSquare size={18} className="text-blue-500"/> Audit Resolution Comments
                        </h4>
                        
                        <form onSubmit={handleSaveComment} className="space-y-4">
                          <textarea
                            value={reviewerComment}
                            onChange={(e) => setReviewerComment(e.target.value)}
                            placeholder="Add comments detailing discrepancy explanations, approvals criteria, or instructions for vendors regarding payment corrections..."
                            className="w-full border border-gray-200 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 h-28"
                          />
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-xs shadow-sm transition-all"
                            >
                              Save Comment
                            </button>
                          </div>
                        </form>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-12 bg-white rounded-xl border border-gray-200 border-dashed">
                      <Receipt className="text-gray-300 mb-4" size={48} />
                      <h3 className="text-lg font-bold text-gray-700">No Invoice Selected</h3>
                      <p className="text-gray-500 text-sm mt-1 max-w-sm">Select an invoice from the queue on the left to begin checking circuit cost discrepancies and auditing billing cycles.</p>
                    </div>
                  )}
                </div>
              </>
            ) : (
              // BILLING ACCOUNT HISTORY MATRIX
              <div className="flex-1 bg-white flex flex-col overflow-hidden h-full">
                {/* Controls */}
                <div className="p-6 border-b border-gray-200 bg-gray-50/50 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex gap-4 items-center">
                    <div>
                      <label className="block text-xs font-semibold text-gray-400 mb-1 uppercase">Vendor Filter</label>
                      <select
                        value={matrixVendorFilter}
                        onChange={(e) => setMatrixVendorFilter(e.target.value)}
                        className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="All">All Vendors</option>
                        {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                      </select>
                    </div>
                  </div>
                  
                  <div className="text-xs text-gray-500 flex items-center gap-3">
                    <span className="font-semibold text-gray-700">Legend:</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 bg-green-500 rounded-full"></span> Paid</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 bg-teal-500 rounded-full"></span> Approved</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 bg-blue-500 rounded-full"></span> In Review</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 bg-red-500 rounded-full"></span> Rejected</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 bg-amber-500 rounded-full"></span> Invoice Awaiting</span>
                  </div>
                </div>

                {/* Matrix Table */}
                <div className="flex-1 overflow-auto p-6">
                  <table className="w-full border-collapse text-left text-sm border border-gray-200">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-500">
                        <th className="py-4 px-6 border-r border-gray-200">Billing Account Details</th>
                        <th className="py-4 px-6 border-r border-gray-200">Cycle</th>
                        {selectedMonths.map(month => (
                          <th key={month} className="py-4 px-6 border-r border-gray-200 text-center">{month}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredAccountsForMatrix.length === 0 ? (
                        <tr>
                          <td colSpan={selectedMonths.length + 2} className="py-8 text-center text-gray-400 italic bg-gray-50/20">
                            No billing accounts found matching filters.
                          </td>
                        </tr>
                      ) : (
                        filteredAccountsForMatrix.map(account => (
                          <tr key={account.id} className="hover:bg-gray-50/40">
                            <td className="py-4 px-6 border-r border-gray-200">
                              <div className="font-bold text-gray-900">{account.account_number}</div>
                              <div className="text-xs text-gray-500 mt-0.5">{account.vendor_name}</div>
                            </td>
                            <td className="py-4 px-6 border-r border-gray-200 font-medium text-xs text-gray-500">
                              {account.billing_cycle}
                            </td>
                            {selectedMonths.map(month => {
                              const status = getMatrixStatus(account, month);
                              const invoiceId = getMatrixInvoiceId(account, month);
                              return (
                                <td key={month} className="py-4 px-6 border-r border-gray-200 text-center">
                                  {invoiceId ? (
                                    <button
                                      onClick={() => {
                                        const found = invoices.find(i => i.id === invoiceId);
                                        if (found) {
                                          setSelectedInvoice(found);
                                          setReviewerComment(found.reviewer_comment || '');
                                          setActiveSubTab('queue');
                                        }
                                      }}
                                      className={`px-3 py-1.5 rounded-full text-xs font-bold hover:scale-105 active:scale-95 transition-all w-full text-center block max-w-[130px] mx-auto border ${getStatusBadgeStyle(status)}`}
                                    >
                                      {status}
                                    </button>
                                  ) : (
                                    <span className={`px-3 py-1.5 rounded-full text-xs font-semibold block max-w-[130px] mx-auto text-center border ${getStatusBadgeStyle(status)}`}>
                                      {status}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Upload Invoice Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl border border-gray-200 shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
            <header className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Plus className="text-blue-600" size={18} />
                Upload & Process Vendor Invoice
              </h3>
              <button onClick={() => setIsUploadModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-lg">
                <X size={20} />
              </button>
            </header>

            <form onSubmit={handleCreateInvoice} className="flex-1 overflow-y-auto p-6 space-y-6">
              
              {/* Form Metadata */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Billing Account *</label>
                  <select
                    required
                    value={newInvoiceData.billing_account}
                    onChange={e => setNewInvoiceData({...newInvoiceData, billing_account: e.target.value, items: []})}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                  >
                    <option value="">Select Billing Account</option>
                    {billingAccounts.map(ba => (
                      <option key={ba.id} value={ba.id}>
                        {ba.account_number} ({ba.vendor_name} - {ba.billing_cycle})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Invoice Number *</label>
                  <input
                    type="text"
                    required
                    value={newInvoiceData.invoice_number}
                    onChange={e => setNewInvoiceData({...newInvoiceData, invoice_number: e.target.value})}
                    placeholder="e.g. INV-9901"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Billing Period *</label>
                  <input
                    type="text"
                    required
                    value={newInvoiceData.billing_period}
                    onChange={e => setNewInvoiceData({...newInvoiceData, billing_period: e.target.value})}
                    placeholder="e.g. 2026-07 or 2026-Q3"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Invoice Date *</label>
                  <input
                    type="date"
                    required
                    value={newInvoiceData.issue_date}
                    onChange={e => setNewInvoiceData({...newInvoiceData, issue_date: e.target.value})}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                  />
                </div>
              </div>

              {/* Upload Input */}
              <div className="bg-blue-50/40 border border-dashed border-blue-200 rounded-xl p-6 text-center space-y-3 relative">
                <FileSpreadsheet className="text-blue-500 mx-auto" size={32} />
                <div>
                  <p className="text-sm font-semibold text-gray-700">Drag or choose Invoice PDF / spreadsheet</p>
                  <p className="text-xs text-gray-500 mt-1">Files are analyzed in real-time to match circuit expected costs.</p>
                </div>
                <input
                  type="file"
                  onChange={handleFileChange}
                  disabled={!newInvoiceData.billing_account}
                  className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed"
                />
                
                {isParsing && (
                  <div className="absolute inset-0 bg-white/90 flex items-center justify-center rounded-xl">
                    <div className="flex items-center gap-3">
                      <RefreshCw className="animate-spin text-blue-600" size={18} />
                      <span className="text-sm font-semibold text-blue-600">Simulating Invoice OCR Parsing & Audit Analysis...</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center border-b border-gray-100 pb-2">
                <h4 className="font-bold text-sm text-gray-700 flex items-center gap-2">
                  <FileText size={16} className="text-blue-500" />
                  Audited Line Items
                </h4>
                <button
                  type="button"
                  onClick={handleAutofillItems}
                  disabled={!newInvoiceData.billing_account}
                  className="text-xs text-blue-600 hover:text-blue-700 disabled:text-gray-400 font-semibold uppercase tracking-wider bg-blue-50 hover:bg-blue-100 disabled:bg-gray-100 px-3 py-1 rounded transition-all"
                >
                  Autofill Circuits expected
                </button>
              </div>

              {/* Line Items Editor */}
              <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
                {newInvoiceData.items.length === 0 ? (
                  <div className="text-center py-8 text-gray-400 italic text-xs bg-gray-50/50 rounded-lg">
                    No items added. Select a billing account and upload a file or autofill.
                  </div>
                ) : (
                  newInvoiceData.items.map((item, index) => {
                    const diff = parseFloat(item.billed_amount || 0) - parseFloat(item.expected_amount);
                    return (
                      <div 
                        key={index} 
                        className={`flex gap-4 items-center p-3 rounded-lg border text-sm transition-all ${
                          diff !== 0 
                            ? 'bg-red-50/40 border-red-200' 
                            : 'bg-green-50/20 border-green-100'
                        }`}
                      >
                        <div className="flex-1 font-semibold text-gray-800">
                          {item.circuit_id}
                          <span className="block text-xs font-normal text-gray-500 mt-0.5">
                            Expected: {formatCost(item.expected_amount)}
                          </span>
                        </div>
                        
                        <div className="w-[150px]">
                          <label className="block text-[10px] font-bold text-gray-400 uppercase mb-0.5">Billed Amount</label>
                          <div className="relative">
                            <span className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400 text-xs">$</span>
                            <input
                              type="number"
                              step="0.01"
                              value={item.billed_amount}
                              onChange={e => handleItemBilledChange(index, e.target.value)}
                              className="w-full pl-6 pr-2 py-1 border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 text-xs"
                            />
                          </div>
                        </div>

                        <div className="w-[100px] text-right pt-4">
                          {diff !== 0 ? (
                            <span className="text-xs font-bold text-red-600">
                              +{formatCost(diff)} diff
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-green-600">Match</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <footer className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 font-semibold rounded-lg text-sm hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingInvoice || newInvoiceData.items.length === 0}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-all shadow-sm flex items-center gap-2"
                >
                  {submittingInvoice ? 'Processing...' : 'Submit & Audit Invoice'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}

      {/* Add Billing Account Modal */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl border border-gray-200 shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <header className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-bold text-gray-800">Create Billing Account</h3>
              <button onClick={() => setIsAccountModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors">
                <X size={20} />
              </button>
            </header>

            <form onSubmit={handleCreateAccount} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Account Number *</label>
                <input
                  type="text"
                  required
                  value={newAccountData.account_number}
                  onChange={e => setNewAccountData({...newAccountData, account_number: e.target.value})}
                  placeholder="e.g. BA-ATT-9801"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Vendor *</label>
                <select
                  required
                  value={newAccountData.vendor}
                  onChange={e => setNewAccountData({...newAccountData, vendor: parseInt(e.target.value)})}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                >
                  <option value="">Select Vendor</option>
                  {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Billing Cycle</label>
                  <select
                    value={newAccountData.billing_cycle}
                    onChange={e => setNewAccountData({...newAccountData, billing_cycle: e.target.value})}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                  >
                    <option>Monthly</option>
                    <option>Quarterly</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Currency</label>
                  <select
                    value={newAccountData.currency}
                    onChange={e => setNewAccountData({...newAccountData, currency: e.target.value})}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 bg-gray-50"
                  >
                    <option>USD</option>
                    <option>EUR</option>
                    <option>GBP</option>
                    <option>INR</option>
                  </select>
                </div>
              </div>

              <footer className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 font-semibold rounded-lg text-sm hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAccount}
                  className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-all shadow-sm"
                >
                  {submittingAccount ? 'Saving...' : 'Save Account'}
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
