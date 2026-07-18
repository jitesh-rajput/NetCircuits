import React, { useState, useEffect, useRef } from 'react';
import { Network, Server, Globe, Search, Plus, X, Edit2, Trash2, Upload, Filter, FileSpreadsheet, Shield, CheckSquare, Square, ClipboardList, Receipt } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import * as XLSX from 'xlsx';

const API_URL = 'http://localhost:8000/api/inventory';

const CURRENCY_SYMBOLS = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹'
};

const getCurrencySymbol = (currency) => CURRENCY_SYMBOLS[currency] || currency || '$';

const formatCost = (cost, currency) => {
  const symbol = getCurrencySymbol(currency);
  return `${symbol}${parseFloat(cost || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const getStatusStyle = (status) => {
  switch (status) {
    case 'Active':
      return 'bg-green-100 text-green-700 border border-green-200';
    case 'Ceased':
      return 'bg-red-100 text-red-700 border border-red-200';
    case 'Under Construction':
      return 'bg-amber-100 text-amber-700 border border-amber-200';
    default:
      return 'bg-gray-100 text-gray-700 border border-gray-200';
  }
};

const EXPORT_FIELDS_META = [
  { key: 'circuit_id', label: 'Circuit ID', category: 'General' },
  { key: 'type', label: 'Circuit Type', category: 'General' },
  { key: 'status', label: 'Status', category: 'General' },
  { key: 'bandwidth', label: 'Bandwidth (Mbps)', category: 'General' },
  { key: 'install_date', label: 'Install Date', category: 'General' },
  { key: 'cease_date', label: 'Cease Date', category: 'General' },
  { key: 'vendor', label: 'Primary Vendor', category: 'Vendor' },
  { key: 'last_mile', label: 'Last Mile Provider', category: 'Vendor' },
  
  { key: 'a_name', label: 'A-End Site Name', category: 'A-End' },
  { key: 'a_region', label: 'A-End Region', category: 'A-End' },
  { key: 'a_city', label: 'A-End City', category: 'A-End' },
  { key: 'a_country', label: 'A-End Country', category: 'A-End' },
  { key: 'a_address', label: 'A-End Address', category: 'A-End' },
  { key: 'a_lat', label: 'A-End Latitude', category: 'A-End' },
  { key: 'a_lng', label: 'A-End Longitude', category: 'A-End' },

  { key: 'b_name', label: 'B-End Site Name', category: 'B-End' },
  { key: 'b_region', label: 'B-End Region', category: 'B-End' },
  { key: 'b_city', label: 'B-End City', category: 'B-End' },
  { key: 'b_country', label: 'B-End Country', category: 'B-End' },
  { key: 'b_address', label: 'B-End Address', category: 'B-End' },
  { key: 'b_lat', label: 'B-End Latitude', category: 'B-End' },
  { key: 'b_lng', label: 'B-End Longitude', category: 'B-End' },

  { key: 'base_cost', label: 'Base Cost', category: 'Financials' },
  { key: 'tax', label: 'Tax %', category: 'Financials' },
  { key: 'other_cost', label: 'Other Costs', category: 'Financials' },
  { key: 'total_cost', label: 'Total Cost', category: 'Financials' },
  { key: 'currency', label: 'Currency', category: 'Financials' },
  { key: 'billing_period', label: 'Billing Period', category: 'Financials' },

  { key: 'contract_type', label: 'Contract Type', category: 'Contracts' },
  { key: 'coupa_po', label: 'Coupa PO', category: 'Contracts' },
  { key: 'budget_ref', label: 'Budget Reference', category: 'Contracts' },
  { key: 'spend_remaining', label: 'Spend Remaining', category: 'Contracts' },
  { key: 'contract_start', label: 'Contract Start Date', category: 'Contracts' },
  { key: 'contract_end', label: 'Contract End Date', category: 'Contracts' },
];

function ColumnFilterPopover({ 
  options, 
  selectedValues, 
  onChange, 
  alignRight 
}) {
  const [search, setSearch] = useState('');
  
  const filteredOptions = options.filter(opt => 
    String(opt || '').toLowerCase().includes(search.toLowerCase())
  );

  const handleToggle = (value) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter(v => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  const handleSelectAll = () => {
    const newSelection = Array.from(new Set([...selectedValues, ...filteredOptions]));
    onChange(newSelection);
  };

  const handleClear = () => {
    onChange(selectedValues.filter(v => !filteredOptions.includes(v)));
  };

  return (
    <div 
      className={`absolute top-full mt-2 w-64 bg-white border border-gray-200 rounded-xl shadow-xl p-3 z-50 text-left font-normal normal-case text-gray-700 ${alignRight ? 'right-0' : 'left-0'}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="relative mb-2">
        <Search className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400" size={13} />
        <input
          type="text"
          placeholder="Filter values..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-7 pr-3 py-1 border border-gray-300 rounded-md text-xs focus:ring-1 focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
        />
      </div>
      
      <div className="max-h-40 overflow-y-auto space-y-1 pr-1 text-xs">
        {filteredOptions.map((opt, i) => {
          const isChecked = selectedValues.includes(opt);
          return (
            <label key={i} className="flex items-center gap-2 py-1 px-1.5 hover:bg-gray-50 rounded cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => handleToggle(opt)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
              />
              <span className="truncate" title={opt}>{opt}</span>
            </label>
          );
        })}
        {filteredOptions.length === 0 && (
          <div className="text-center py-4 text-gray-400 italic">No values found.</div>
        )}
      </div>

      <div className="flex justify-between items-center mt-2.5 pt-2 border-t border-gray-200 text-[10px] font-bold text-gray-500">
        <button type="button" onClick={handleSelectAll} className="text-blue-600 hover:text-blue-700 transition-colors uppercase">Select All</button>
        <button type="button" onClick={handleClear} className="text-gray-500 hover:text-gray-600 transition-colors uppercase">Clear</button>
      </div>
    </div>
  );
}

export default function InventoryDashboard() {
  const [circuits, setCircuits] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [sites, setSites] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilterColumn, setActiveFilterColumn] = useState(null);

  // Column Filters State
  const [columnFilters, setColumnFilters] = useState({
    circuit_id: [],
    type: [],
    vendor: [],
    last_mile: [],
    status: [],
    bandwidth: [],
    a_site: [],
    a_region: [],
    a_city: [],
    b_site: [],
    b_region: [],
    b_city: [],
    cost: [],
    billing_period: [],
    spend_remaining: [],
    po_budget: [],
  });

  // Modals state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [selectedCircuit, setSelectedCircuit] = useState(null);
  const [formMode, setFormMode] = useState('add');
  
  // Excel Upload State
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  // Export Checkboxes Selection State
  const [exportFields, setExportFields] = useState(
    EXPORT_FIELDS_META.reduce((acc, field) => ({ ...acc, [field.key]: true }), {})
  );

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

  const getUniqueValues = (key) => {
    const values = new Set();
    circuits.forEach(c => {
      let val = '';
      switch (key) {
        case 'circuit_id':
          val = c.circuit_id;
          break;
        case 'type':
          val = c.type;
          break;
        case 'vendor':
          val = c.vendor_details?.name || 'N/A';
          break;
        case 'last_mile':
          val = vendors.find(v => v.id === c.last_mile_provider)?.name || 'N/A';
          break;
        case 'status':
          val = c.status;
          break;
        case 'bandwidth':
          val = `${c.bandwidth_mbps} Mbps`;
          break;
        case 'a_site':
          val = c.endpoint_a_details?.name || 'N/A';
          break;
        case 'a_region':
          val = c.endpoint_a_details?.location_details?.region || 'N/A';
          break;
        case 'a_city':
          val = c.endpoint_a_details?.location_details?.city || 'N/A';
          break;
        case 'b_site':
          val = c.endpoint_b_details?.name || 'N/A';
          break;
        case 'b_region':
          val = c.endpoint_b_details?.location_details?.region || 'N/A';
          break;
        case 'b_city':
          val = c.endpoint_b_details?.location_details?.city || 'N/A';
          break;
        case 'cost':
          val = c.financials ? formatCost(c.financials.total_cost, c.financials.currency) : 'N/A';
          break;
        case 'billing_period':
          val = c.financials?.billing_period || 'N/A';
          break;
        case 'spend_remaining':
          val = c.contracts && c.contracts[0]?.spend_remaining !== null && c.contracts[0]?.spend_remaining !== undefined
            ? formatCost(c.contracts[0].spend_remaining, c.financials?.currency)
            : 'N/A';
          break;
        case 'po_budget':
          val = c.contracts && c.contracts[0]
            ? `${c.contracts[0].coupa_number} (Ref: ${c.contracts[0].budget_reference || 'N/A'})`
            : 'N/A';
          break;
        default:
          val = '';
      }
      if (val !== undefined && val !== null) {
        values.add(String(val));
      }
    });
    return Array.from(values).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  };

  const filteredCircuits = circuits.filter(c => {
    // 1. Global Search
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const vendorName = c.vendor_details?.name?.toLowerCase() || '';
      const lastMileName = vendors.find(v => v.id === c.last_mile_provider)?.name?.toLowerCase() || '';
      const cityA = c.endpoint_a_details?.location_details?.city?.toLowerCase() || '';
      const regionA = c.endpoint_a_details?.location_details?.region?.toLowerCase() || '';
      const cityB = c.endpoint_b_details?.location_details?.city?.toLowerCase() || '';
      const regionB = c.endpoint_b_details?.location_details?.region?.toLowerCase() || '';
      
      const matchesGlobal = (
        c.circuit_id.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q) ||
        c.status.toLowerCase().includes(q) ||
        vendorName.includes(q) ||
        lastMileName.includes(q) ||
        c.bandwidth_mbps.toString().includes(q) ||
        cityA.includes(q) ||
        regionA.includes(q) ||
        cityB.includes(q) ||
        regionB.includes(q)
      );
      if (!matchesGlobal) return false;
    }

    // 2. Column Filters
    for (const [key, selectedList] of Object.entries(columnFilters)) {
      if (!selectedList || selectedList.length === 0) continue;
      
      let itemValue = '';
      switch (key) {
        case 'circuit_id':
          itemValue = c.circuit_id;
          break;
        case 'type':
          itemValue = c.type;
          break;
        case 'vendor':
          itemValue = c.vendor_details?.name || 'N/A';
          break;
        case 'last_mile':
          itemValue = vendors.find(v => v.id === c.last_mile_provider)?.name || 'N/A';
          break;
        case 'status':
          itemValue = c.status;
          break;
        case 'bandwidth':
          itemValue = `${c.bandwidth_mbps} Mbps`;
          break;
        case 'a_site':
          itemValue = c.endpoint_a_details?.name || 'N/A';
          break;
        case 'a_region':
          itemValue = c.endpoint_a_details?.location_details?.region || 'N/A';
          break;
        case 'a_city':
          itemValue = c.endpoint_a_details?.location_details?.city || 'N/A';
          break;
        case 'b_site':
          itemValue = c.endpoint_b_details?.name || 'N/A';
          break;
        case 'b_region':
          itemValue = c.endpoint_b_details?.location_details?.region || 'N/A';
          break;
        case 'b_city':
          itemValue = c.endpoint_b_details?.location_details?.city || 'N/A';
          break;
        case 'cost':
          itemValue = c.financials ? formatCost(c.financials.total_cost, c.financials.currency) : 'N/A';
          break;
        case 'billing_period':
          itemValue = c.financials?.billing_period || 'N/A';
          break;
        case 'spend_remaining':
          itemValue = c.contracts && c.contracts[0]?.spend_remaining !== null && c.contracts[0]?.spend_remaining !== undefined
            ? formatCost(c.contracts[0].spend_remaining, c.financials?.currency)
            : 'N/A';
          break;
        case 'po_budget':
          itemValue = c.contracts && c.contracts[0]
            ? `${c.contracts[0].coupa_number} (Ref: ${c.contracts[0].budget_reference || 'N/A'})`
            : 'N/A';
          break;
        default:
          itemValue = '';
      }
      
      if (!selectedList.includes(String(itemValue))) return false;
    }

    return true;
  });

  const activeCount = filteredCircuits.filter(c => c.status === 'Active').length;
  
  // Calculate total monthly spend dynamically based on the filtered selection (represented in GBP)
  const totalSpendGBP = filteredCircuits.reduce((sum, c) => {
    return sum + (c.financials ? parseFloat(c.financials.total_cost || 0) : 0);
  }, 0);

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
      
      if (payload.financials.base_cost) {
        const base = parseFloat(payload.financials.base_cost || 0);
        const tax = parseFloat(payload.financials.tax_percentage || 0);
        const other = parseFloat(payload.financials.other_cost || 0);
        payload.financials.total_cost = base + (base * tax / 100) + other;
      } else {
        delete payload.financials;
      }
      
      payload.install_date = payload.install_date || null;
      payload.cease_date = payload.cease_date || null;
      payload.last_mile_provider = payload.last_mile_provider || null;

      if (contractData.coupa_number) {
         if(!contractData.start_date) {
            alert("Contract Start Date is required if Coupa Number is provided.");
            return;
         }
         let cleanContract = {...contractData};
         if(!cleanContract.spend_remaining) cleanContract.spend_remaining = null;
         if(!cleanContract.budget_reference) cleanContract.budget_reference = null;
         if(!cleanContract.end_date) cleanContract.end_date = null;
         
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

  const selectAllExportFields = (val) => {
    setExportFields(
      EXPORT_FIELDS_META.reduce((acc, field) => ({ ...acc, [field.key]: val }), {})
    );
  };

  const handleExportToExcel = () => {
    const dataToExport = filteredCircuits.map(c => {
      const row = {};
      const activeContract = c.contracts && c.contracts.length > 0 ? c.contracts[0] : null;

      if (exportFields.circuit_id) row['Circuit ID'] = c.circuit_id;
      if (exportFields.type) row['Type'] = c.type;
      if (exportFields.status) row['Status'] = c.status;
      if (exportFields.bandwidth) row['Bandwidth (Mbps)'] = c.bandwidth_mbps;
      if (exportFields.install_date) row['Install Date'] = c.install_date || 'N/A';
      if (exportFields.cease_date) row['Cease Date'] = c.cease_date || 'N/A';
      if (exportFields.vendor) row['Primary Vendor'] = c.vendor_details?.name || 'N/A';
      if (exportFields.last_mile) {
        row['Last Mile Provider'] = vendors.find(v => v.id === c.last_mile_provider)?.name || 'N/A';
      }
      
      if (exportFields.a_name) row['A-End Name'] = c.endpoint_a_details?.name || 'N/A';
      if (exportFields.a_region) row['A-End Region'] = c.endpoint_a_details?.location_details?.region || 'N/A';
      if (exportFields.a_city) row['A-End City'] = c.endpoint_a_details?.location_details?.city || 'N/A';
      if (exportFields.a_country) row['A-End Country'] = c.endpoint_a_details?.location_details?.country || 'N/A';
      if (exportFields.a_address) row['A-End Address'] = c.endpoint_a_details?.address || 'N/A';
      if (exportFields.a_lat) row['A-End Lat'] = c.endpoint_a_details?.latitude || 'N/A';
      if (exportFields.a_lng) row['A-End Lng'] = c.endpoint_a_details?.longitude || 'N/A';

      if (exportFields.b_name) row['B-End Name'] = c.endpoint_b_details?.name || 'N/A';
      if (exportFields.b_region) row['B-End Region'] = c.endpoint_b_details?.location_details?.region || 'N/A';
      if (exportFields.b_city) row['B-End City'] = c.endpoint_b_details?.location_details?.city || 'N/A';
      if (exportFields.b_country) row['B-End Country'] = c.endpoint_b_details?.location_details?.country || 'N/A';
      if (exportFields.b_address) row['B-End Address'] = c.endpoint_b_details?.address || 'N/A';
      if (exportFields.b_lat) row['B-End Lat'] = c.endpoint_b_details?.latitude || 'N/A';
      if (exportFields.b_lng) row['B-End Lng'] = c.endpoint_b_details?.longitude || 'N/A';

      if (exportFields.base_cost) row['Base Cost'] = c.financials?.base_cost || 0;
      if (exportFields.tax) row['Tax %'] = c.financials?.tax_percentage || 0;
      if (exportFields.other_cost) row['Other Cost'] = c.financials?.other_cost || 0;
      if (exportFields.total_cost) row['Total Cost'] = c.financials?.total_cost || 0;
      if (exportFields.currency) row['Currency'] = c.financials?.currency || 'N/A';
      if (exportFields.billing_period) row['Billing Period'] = c.financials?.billing_period || 'N/A';

      if (exportFields.contract_type) row['Contract Type'] = activeContract?.contract_type || 'N/A';
      if (exportFields.coupa_po) row['Coupa PO'] = activeContract?.coupa_number || 'N/A';
      if (exportFields.budget_ref) row['Budget Reference'] = activeContract?.budget_reference || 'N/A';
      if (exportFields.spend_remaining) row['Spend Remaining'] = activeContract?.spend_remaining || 0;
      if (exportFields.contract_start) row['Contract Start Date'] = activeContract?.start_date || 'N/A';
      if (exportFields.contract_end) row['Contract End Date'] = activeContract?.end_date || 'N/A';
      
      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Inventory Report');
    XLSX.writeFile(workbook, `NetCircuits_Inventory_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    setIsExportModalOpen(false);
  };

  const handleResetAllFilters = () => {
    setColumnFilters({
      circuit_id: [],
      type: [],
      vendor: [],
      last_mile: [],
      status: [],
      bandwidth: [],
      a_site: [],
      a_region: [],
      a_city: [],
      b_site: [],
      b_region: [],
      b_city: [],
      cost: [],
      billing_period: [],
      spend_remaining: [],
      po_budget: [],
    });
    setSearchQuery('');
  };

  // Compile active filters tags
  const activeFilterTags = [];
  Object.entries(columnFilters).forEach(([key, list]) => {
    if (list && list.length > 0) {
      let label = key;
      if (key === 'circuit_id') label = 'Circuit ID';
      else if (key === 'type') label = 'Circuit Type';
      else if (key === 'vendor') label = 'Primary Vendor';
      else if (key === 'last_mile') label = 'Last Mile Provider';
      else if (key === 'status') label = 'Status';
      else if (key === 'bandwidth') label = 'Bandwidth';
      else if (key === 'a_site') label = 'A-End Site';
      else if (key === 'a_region') label = 'A-End Region';
      else if (key === 'a_city') label = 'A-End City';
      else if (key === 'b_site') label = 'B-End Site';
      else if (key === 'b_region') label = 'B-End Region';
      else if (key === 'b_city') label = 'B-End City';
      else if (key === 'cost') label = 'Cost/Mo';
      else if (key === 'billing_period') label = 'Billing Period';
      else if (key === 'spend_remaining') label = 'Spend Remaining';
      else if (key === 'po_budget') label = 'PO/Budget';

      activeFilterTags.push({
        key,
        label,
        value: list.join(', ')
      });
    }
  });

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
          <Link to="/orders" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium"><ClipboardList size={20} /><span>Order Track</span></Link>
          <Link to="/invoices" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium"><Receipt size={20} /><span>Invoices</span></Link>
          <Link to="/admin" className="flex items-center gap-3 px-4 py-3 text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg font-medium"><Shield size={20} /><span>Admin Portal</span></Link>
        </nav>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-8 py-5 flex justify-between items-center z-10">
          <h2 className="text-2xl font-semibold text-gray-800">Inventory Dashboard</h2>
          <div className="flex items-center gap-3">
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input 
                type="text" placeholder="Global Search..." 
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 w-64 text-sm"
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {activeFilterTags.length > 0 && (
              <button onClick={handleResetAllFilters} className="border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800 transition-all font-semibold text-xs px-3 py-2 rounded-lg flex items-center gap-1.5">
                <X size={14} /> Clear All
              </button>
            )}

            <button onClick={() => setIsExportModalOpen(true)} className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-4 py-2 rounded-lg flex items-center gap-2 font-semibold shadow-sm transition-all text-sm">
              <FileSpreadsheet size={18} /> Export Report
            </button>
            
            <div className="h-6 w-px bg-gray-300 mx-1"></div>
            
            <input type="file" ref={fileInputRef} className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
            <button onClick={() => fileInputRef.current.click()} disabled={uploading} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium shadow-md transition-all text-sm">
              <FileSpreadsheet size={18} />
              {uploading ? 'Uploading...' : 'Excel Upload'}
            </button>

            <button onClick={openAddForm} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 font-medium shadow-md transition-all text-sm">
              <Plus size={18} /> New Circuit
            </button>
          </div>
        </header>

        {activeFilterTags.length > 0 && (
          <div className="bg-white border-b border-gray-200 px-8 py-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-600 animate-fade-in shadow-xs">
            <span className="uppercase tracking-wider text-gray-400 text-[10px]">Active Filters:</span>
            {activeFilterTags.map(tag => (
              <span key={tag.key} className="bg-blue-50 border border-blue-100 text-blue-700 px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-2xs">
                <span>{tag.label}: <span className="font-bold">{tag.value}</span></span>
                <button 
                  onClick={() => setColumnFilters({ ...columnFilters, [tag.key]: [] })} 
                  className="hover:text-blue-900 bg-blue-100 hover:bg-blue-200 p-0.5 rounded-full"
                >
                  <X size={10} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-auto p-8 bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
              <div><p className="text-sm font-medium text-gray-500 mb-1">Total Circuits</p><h3 className="text-3xl font-bold text-gray-800">{filteredCircuits.length} / {circuits.length}</h3></div>
              <div className="p-3 bg-blue-50 rounded-full text-blue-600"><Network size={24} /></div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
              <div><p className="text-sm font-medium text-gray-500 mb-1">Active Circuits</p><h3 className="text-3xl font-bold text-green-700">{filteredCircuits.filter(c => c.status === 'Active').length} / {activeCount}</h3></div>
              <div className="p-3 bg-green-50 rounded-full text-green-600"><Server size={24} /></div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex items-center justify-between">
              <div><p className="text-sm font-medium text-gray-500 mb-1">Monthly Spend (GBP)</p><h3 className="text-3xl font-bold text-purple-700">£{totalSpendGBP.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3></div>
              <div className="p-3 bg-purple-50 rounded-full text-purple-600"><Globe size={24} /></div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[2200px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-extrabold text-blue-600 uppercase tracking-wider">
                  
                  {/* Circuit ID */}
                  <th className={`px-6 py-4 sticky left-0 bg-gray-50 border-r border-gray-200 relative ${activeFilterColumn === 'circuit_id' ? 'z-30' : 'z-10'}`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className="tracking-wide">Circuit ID</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'circuit_id' ? null : 'circuit_id'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.circuit_id.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'circuit_id' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('circuit_id')} selectedValues={columnFilters.circuit_id} onChange={(vals) => setColumnFilters({...columnFilters, circuit_id: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Type */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Type</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'type' ? null : 'type'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.type.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'type' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('type')} selectedValues={columnFilters.type} onChange={(vals) => setColumnFilters({...columnFilters, type: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Vendor */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Vendor</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'vendor' ? null : 'vendor'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.vendor.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'vendor' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('vendor')} selectedValues={columnFilters.vendor} onChange={(vals) => setColumnFilters({...columnFilters, vendor: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Last Mile */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Last Mile</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'last_mile' ? null : 'last_mile'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.last_mile.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'last_mile' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('last_mile')} selectedValues={columnFilters.last_mile} onChange={(vals) => setColumnFilters({...columnFilters, last_mile: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Status */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Status</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'status' ? null : 'status'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.status.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'status' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('status')} selectedValues={columnFilters.status} onChange={(vals) => setColumnFilters({...columnFilters, status: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Bandwidth */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Bandwidth</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'bandwidth' ? null : 'bandwidth'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.bandwidth.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'bandwidth' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('bandwidth')} selectedValues={columnFilters.bandwidth} onChange={(vals) => setColumnFilters({...columnFilters, bandwidth: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint A Site */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>A-End Site</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'a_site' ? null : 'a_site'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.a_site.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'a_site' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('a_site')} selectedValues={columnFilters.a_site} onChange={(vals) => setColumnFilters({...columnFilters, a_site: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint A Region */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>A-End Region</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'a_region' ? null : 'a_region'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.a_region.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'a_region' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('a_region')} selectedValues={columnFilters.a_region} onChange={(vals) => setColumnFilters({...columnFilters, a_region: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint A City */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>A-End City</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'a_city' ? null : 'a_city'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.a_city.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'a_city' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('a_city')} selectedValues={columnFilters.a_city} onChange={(vals) => setColumnFilters({...columnFilters, a_city: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint A Address */}
                  <th className="px-6 py-4">A-End Address</th>

                  {/* Endpoint B Site */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>B-End Site</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'b_site' ? null : 'b_site'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.b_site.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'b_site' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('b_site')} selectedValues={columnFilters.b_site} onChange={(vals) => setColumnFilters({...columnFilters, b_site: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint B Region */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>B-End Region</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'b_region' ? null : 'b_region'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.b_region.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'b_region' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('b_region')} selectedValues={columnFilters.b_region} onChange={(vals) => setColumnFilters({...columnFilters, b_region: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint B City */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>B-End City</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'b_city' ? null : 'b_city'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.b_city.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'b_city' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('b_city')} selectedValues={columnFilters.b_city} onChange={(vals) => setColumnFilters({...columnFilters, b_city: vals})} alignRight={false} />
                      </>
                    )}
                  </th>

                  {/* Endpoint B Address */}
                  <th className="px-6 py-4">B-End Address</th>

                  {/* Cost */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Cost (Total)</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'cost' ? null : 'cost'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.cost.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'cost' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('cost')} selectedValues={columnFilters.cost} onChange={(vals) => setColumnFilters({...columnFilters, cost: vals})} alignRight={true} />
                      </>
                    )}
                  </th>

                  {/* Billing Period */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Billing Period</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'billing_period' ? null : 'billing_period'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.billing_period.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'billing_period' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('billing_period')} selectedValues={columnFilters.billing_period} onChange={(vals) => setColumnFilters({...columnFilters, billing_period: vals})} alignRight={true} />
                      </>
                    )}
                  </th>

                  {/* Spend Remaining */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Spend Remaining</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'spend_remaining' ? null : 'spend_remaining'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.spend_remaining.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'spend_remaining' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('spend_remaining')} selectedValues={columnFilters.spend_remaining} onChange={(vals) => setColumnFilters({...columnFilters, spend_remaining: vals})} alignRight={true} />
                      </>
                    )}
                  </th>

                  {/* PO / Budget */}
                  <th className="px-6 py-4 relative">
                    <div className="flex items-center justify-between gap-1">
                      <span>Active PO / Budget</span>
                      <button onClick={(e) => { e.stopPropagation(); setActiveFilterColumn(activeFilterColumn === 'po_budget' ? null : 'po_budget'); }} className={`p-1 rounded hover:bg-gray-200 transition-colors ${columnFilters.po_budget.length > 0 ? 'text-blue-600 bg-blue-50 border border-blue-200' : 'text-gray-400'}`}>
                        <Filter size={11} />
                      </button>
                    </div>
                    {activeFilterColumn === 'po_budget' && (
                      <>
                        <div className="fixed inset-0 z-40 cursor-default" onClick={() => setActiveFilterColumn(null)}></div>
                        <ColumnFilterPopover options={getUniqueValues('po_budget')} selectedValues={columnFilters.po_budget} onChange={(vals) => setColumnFilters({...columnFilters, po_budget: vals})} alignRight={true} />
                      </>
                    )}
                  </th>

                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredCircuits.map((c) => {
                  const lastMileName = vendors.find(v => v.id === c.last_mile_provider)?.name || 'N/A';
                  const activeContract = c.contracts && c.contracts.length > 0 ? c.contracts[0] : null;
                  
                  return (
                    <tr key={c.id} onClick={() => {setSelectedCircuit(c); setIsDetailsOpen(true);}} className="hover:bg-blue-50/50 cursor-pointer transition-colors text-sm">
                      
                      {/* Circuit ID */}
                      <td className="px-6 py-4 font-bold text-gray-800 sticky left-0 bg-white group-hover:bg-blue-50/50 border-r border-gray-200 z-10 shadow-[2px_0_5px_rgba(0,0,0,0.02)]">
                        {c.circuit_id}
                      </td>
                      
                      <td className="px-6 py-4 text-gray-600 font-semibold">{c.type}</td>
                      <td className="px-6 py-4 text-gray-800 font-medium">{c.vendor_details?.name}</td>
                      <td className="px-6 py-4 text-gray-500">{lastMileName}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${getStatusStyle(c.status)}`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-600 font-mono font-medium">{c.bandwidth_mbps} Mbps</td>
                      
                      {/* Endpoint A Site */}
                      <td className="px-6 py-4 font-semibold text-gray-850">{c.endpoint_a_details?.name || 'N/A'}</td>
                      {/* Endpoint A Region */}
                      <td className="px-6 py-4 text-gray-600 font-medium">{c.endpoint_a_details?.location_details?.region || 'N/A'}</td>
                      {/* Endpoint A City */}
                      <td className="px-6 py-4 text-gray-600 font-medium">{c.endpoint_a_details?.location_details?.city || 'N/A'}</td>
                      {/* Endpoint A Address */}
                      <td className="px-6 py-4 text-gray-500 max-w-xs truncate" title={c.endpoint_a_details?.address}>{c.endpoint_a_details?.address || 'N/A'}</td>

                      {/* Endpoint B Site */}
                      <td className="px-6 py-4 font-semibold text-gray-855">{c.endpoint_b_details?.name || 'N/A'}</td>
                      {/* Endpoint B Region */}
                      <td className="px-6 py-4 text-gray-600 font-medium">{c.endpoint_b_details?.location_details?.region || 'N/A'}</td>
                      {/* Endpoint B City */}
                      <td className="px-6 py-4 text-gray-600 font-medium">{c.endpoint_b_details?.location_details?.city || 'N/A'}</td>
                      {/* Endpoint B Address */}
                      <td className="px-6 py-4 text-gray-500 max-w-xs truncate" title={c.endpoint_b_details?.address}>{c.endpoint_b_details?.address || 'N/A'}</td>

                      <td className="px-6 py-4">
                        <div className="font-bold text-gray-900">
                          {c.financials ? formatCost(c.financials.total_cost, c.financials.currency) : 'N/A'}
                        </div>
                        {c.financials && (
                          <div className="text-xs text-gray-400">
                            Base: {formatCost(c.financials.base_cost, c.financials.currency)}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-600 font-medium">{c.financials?.billing_period || 'N/A'}</td>
                      <td className="px-6 py-4 text-gray-700 font-semibold font-mono">
                        {activeContract && activeContract.spend_remaining !== null 
                          ? formatCost(activeContract.spend_remaining, c.financials?.currency) 
                          : 'N/A'}
                      </td>
                      <td className="px-6 py-4">
                        {activeContract ? (
                          <div>
                            <div className="font-semibold text-gray-800">{activeContract.coupa_number}</div>
                            <div className="text-xs text-gray-500 font-medium">Ref: {activeContract.budget_reference || 'N/A'}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">No Contract</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-3 text-gray-400">
                          <button onClick={(e) => openEditForm(c, e)} className="hover:text-blue-600 transition-colors p-1.5 hover:bg-blue-50 rounded-lg">
                            <Edit2 size={15} />
                          </button>
                          <button onClick={(e) => handleDelete(c.id, e)} className="hover:text-red-600 transition-colors p-1.5 hover:bg-red-50 rounded-lg">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredCircuits.length === 0 && (
                  <tr>
                    <td colSpan="19" className="text-center py-10 text-gray-400 italic">
                      No circuits match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Side Drawer: Details */}
      {isDetailsOpen && selectedCircuit && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={() => setIsDetailsOpen(false)}></div>
          <div className="relative w-[480px] bg-white h-full shadow-2xl flex flex-col transform transition-transform animate-slide-left z-10">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <div>
                <h3 className="text-xl font-bold text-gray-900">{selectedCircuit.circuit_id}</h3>
                <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider mt-0.5">{selectedCircuit.type}</p>
              </div>
              <button onClick={() => setIsDetailsOpen(false)} className="text-gray-400 hover:text-gray-700 p-1.5 hover:bg-gray-100 rounded-full"><X size={20}/></button>
            </div>
            <div className="p-6 flex-1 overflow-auto space-y-6">
              
              {/* General Specs */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">General Specifications</h4>
                <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <div><p className="text-xs text-gray-400 font-semibold uppercase">Status</p><span className={`px-2 py-0.5 rounded-full text-xs font-bold inline-block mt-1 ${getStatusStyle(selectedCircuit.status)}`}>{selectedCircuit.status}</span></div>
                  <div><p className="text-xs text-gray-400 font-semibold uppercase">Bandwidth</p><p className="font-bold text-gray-900 text-sm mt-0.5">{selectedCircuit.bandwidth_mbps} Mbps</p></div>
                  <div><p className="text-xs text-gray-400 font-semibold uppercase">Primary Vendor</p><p className="font-semibold text-gray-800 text-sm mt-0.5">{selectedCircuit.vendor_details?.name}</p></div>
                  <div><p className="text-xs text-gray-400 font-semibold uppercase">Last Mile Vendor</p><p className="font-semibold text-gray-800 text-sm mt-0.5">{vendors.find(v => v.id === selectedCircuit.last_mile_provider)?.name || 'Same as Primary'}</p></div>
                  <div><p className="text-xs text-gray-400 font-semibold uppercase">Install Date</p><p className="font-medium text-gray-800 text-sm mt-0.5">{selectedCircuit.install_date || 'N/A'}</p></div>
                  <div><p className="text-xs text-gray-400 font-semibold uppercase">Cease Date</p><p className="font-medium text-gray-800 text-sm mt-0.5">{selectedCircuit.cease_date || 'N/A'}</p></div>
                </div>
              </div>
              
              {/* Endpoints Location Details */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Connectivity Endpoints</h4>
                <div className="space-y-4">
                  <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/50">
                    <p className="text-xs text-blue-600 font-bold uppercase tracking-wider mb-1">A-End Location</p>
                    <p className="font-bold text-blue-900 text-sm">{selectedCircuit.endpoint_a_details?.name || 'N/A'}</p>
                    <p className="text-xs text-blue-700 font-semibold mt-1">
                      {selectedCircuit.endpoint_a_details?.location_details?.city}, {selectedCircuit.endpoint_a_details?.location_details?.country} ({selectedCircuit.endpoint_a_details?.location_details?.region})
                    </p>
                    <p className="text-xs text-blue-600/80 mt-1.5 font-medium">{selectedCircuit.endpoint_a_details?.address}</p>
                    {selectedCircuit.endpoint_a_details?.latitude && (
                      <p className="text-[10px] font-mono text-blue-500 mt-2">Lat/Lng: {selectedCircuit.endpoint_a_details.latitude}, {selectedCircuit.endpoint_a_details.longitude}</p>
                    )}
                  </div>
                  <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100/50">
                    <p className="text-xs text-indigo-600 font-bold uppercase tracking-wider mb-1">B-End Location</p>
                    <p className="font-bold text-indigo-900 text-sm">{selectedCircuit.endpoint_b_details?.name || 'N/A'}</p>
                    <p className="text-xs text-indigo-700 font-semibold mt-1">
                      {selectedCircuit.endpoint_b_details?.location_details?.city}, {selectedCircuit.endpoint_b_details?.location_details?.country} ({selectedCircuit.endpoint_b_details?.location_details?.region})
                    </p>
                    <p className="text-xs text-indigo-600/80 mt-1.5 font-medium">{selectedCircuit.endpoint_b_details?.address}</p>
                    {selectedCircuit.endpoint_b_details?.latitude && (
                      <p className="text-[10px] font-mono text-indigo-500 mt-2">Lat/Lng: {selectedCircuit.endpoint_b_details.latitude}, {selectedCircuit.endpoint_b_details.longitude}</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Financial Costs */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Financials & Costs</h4>
                {selectedCircuit.financials ? (
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <div className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100"><span className="text-gray-500">Billing Period</span><span className="font-semibold text-gray-800">{selectedCircuit.financials.billing_period}</span></div>
                    <div className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100"><span className="text-gray-500">Currency</span><span className="font-semibold text-gray-800">{selectedCircuit.financials.currency}</span></div>
                    <div className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100"><span className="text-gray-500">Base Cost</span><span className="font-semibold text-gray-800">{formatCost(selectedCircuit.financials.base_cost, selectedCircuit.financials.currency)}</span></div>
                    <div className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100"><span className="text-gray-500">Tax Percentage</span><span className="font-semibold text-gray-800">{selectedCircuit.financials.tax_percentage}%</span></div>
                    <div className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100"><span className="text-gray-500">Other Cost</span><span className="font-semibold text-gray-800">{formatCost(selectedCircuit.financials.other_cost, selectedCircuit.financials.currency)}</span></div>
                    <div className="flex justify-between items-center pt-3 mt-1.5 font-bold text-base text-gray-900">
                      <span>Total Invoice Cost</span><span>{formatCost(selectedCircuit.financials.total_cost, selectedCircuit.financials.currency)}</span>
                    </div>
                  </div>
                ) : <p className="text-sm text-gray-400 italic">No financial data assigned.</p>}
              </div>

              {/* Commercial Contracts */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Commercial Contracts</h4>
                {selectedCircuit.contracts && selectedCircuit.contracts.length > 0 ? (
                  <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200/60 space-y-2">
                    <div className="flex justify-between items-center text-sm"><span className="text-amber-800 font-medium">Contract Type</span><span className="font-semibold text-amber-950">{selectedCircuit.contracts[0].contract_type}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-amber-800 font-medium">Coupa PO Number</span><span className="font-semibold text-amber-950 font-mono">{selectedCircuit.contracts[0].coupa_number}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-amber-800 font-medium">Budget Reference</span><span className="font-semibold text-amber-950">{selectedCircuit.contracts[0].budget_reference || 'N/A'}</span></div>
                    <div className="flex justify-between items-center text-sm"><span className="text-amber-800 font-medium">Spend Remaining</span><span className="font-bold text-amber-955 font-mono">{formatCost(selectedCircuit.contracts[0].spend_remaining, selectedCircuit.financials?.currency)}</span></div>
                    <div className="flex justify-between items-center text-xs text-amber-700 pt-2 border-t border-amber-200 mt-2 font-medium">
                      <span>Dates: {selectedCircuit.contracts[0].start_date} to {selectedCircuit.contracts[0].end_date || 'Ongoing'}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${selectedCircuit.contracts[0].is_active ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>{selectedCircuit.contracts[0].is_active ? 'Active' : 'Expired'}</span>
                    </div>
                  </div>
                ) : <p className="text-sm text-gray-400 italic">No active contracts assigned.</p>}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Export Selection Modal */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setIsExportModalOpen(false)}></div>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-fade-in flex flex-col max-h-[85vh] z-10">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <div>
                <h3 className="text-lg font-bold text-gray-800">Customize Export Fields</h3>
                <p className="text-xs text-gray-400 mt-0.5">Select the columns to include in the generated Excel report.</p>
              </div>
              <button onClick={() => setIsExportModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
            </div>
            
            <div className="flex-1 overflow-auto p-6 space-y-6">
              <div className="flex justify-between items-center pb-2 border-b border-gray-100">
                <span className="text-sm font-semibold text-gray-600 font-sans">Filters Applied: {activeFilterTags.length > 0 || searchQuery ? 'Yes' : 'None'}</span>
                <div className="flex gap-3 text-sm">
                  <button onClick={() => selectAllExportFields(true)} className="text-blue-600 hover:underline font-semibold">Select All</button>
                  <span className="text-gray-300">|</span>
                  <button onClick={() => selectAllExportFields(false)} className="text-blue-600 hover:underline font-semibold">Deselect All</button>
                </div>
              </div>

              {/* Grouping Fields by Category */}
              {['General', 'Vendor', 'A-End', 'B-End', 'Financials', 'Contracts'].map(category => {
                const categoryFields = EXPORT_FIELDS_META.filter(f => f.category === category);
                return (
                  <div key={category} className="space-y-3">
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">{category} Fields</h4>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {categoryFields.map(field => (
                        <label key={field.key} className="flex items-center gap-2.5 p-2.5 border border-gray-100 rounded-lg hover:bg-gray-50 cursor-pointer text-sm font-medium text-gray-700">
                          <input 
                            type="checkbox"
                            checked={exportFields[field.key]}
                            onChange={e => setExportFields({ ...exportFields, [field.key]: e.target.checked })}
                            className="h-4.5 w-4.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span>{field.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
              <button onClick={() => setIsExportModalOpen(false)} className="px-5 py-2 border border-gray-300 rounded-lg text-gray-700 font-semibold hover:bg-gray-100 text-sm">Cancel</button>
              <button onClick={handleExportToExcel} className="px-5 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 shadow-md text-sm flex items-center gap-2">
                <FileSpreadsheet size={16} /> Download Report ({filteredCircuits.length} records)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center py-10">
          <div className="absolute inset-0 bg-black/50" onClick={() => setIsFormOpen(false)}></div>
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
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Circuit ID</label><input type="text" required value={formData.circuit_id} onChange={e => setFormData({...formData, circuit_id: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
                    <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option>MPLS</option><option>Internet</option><option>SDWAN</option><option>Point-to-Point</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Status</label>
                    <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option>Active</option><option>Ceased</option><option>Under Construction</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Bandwidth (Mbps)</label><input type="number" required value={formData.bandwidth_mbps} onChange={e => setFormData({...formData, bandwidth_mbps: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Install Date</label><input type="date" value={formData.install_date} onChange={e => setFormData({...formData, install_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Cease Date</label><input type="date" value={formData.cease_date} onChange={e => setFormData({...formData, cease_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                </div>
              </div>

              {/* Endpoints & Vendor */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
                <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Globe size={18} className="text-blue-500"/> 2. Connectivity & Vendors</h4>
                <div className="grid grid-cols-2 gap-5 mb-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Primary Vendor</label>
                    <select required value={formData.vendor} onChange={e => setFormData({...formData, vendor: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option value="" disabled>Select Vendor</option>
                      {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Last Mile Provider (Optional)</label>
                    <select value={formData.last_mile_provider || ''} onChange={e => setFormData({...formData, last_mile_provider: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option value="">None / Same as Primary</option>
                      {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-blue-600 mb-1">Endpoint A (Site)</label>
                    <select required value={formData.endpoint_a} onChange={e => setFormData({...formData, endpoint_a: e.target.value})} className="w-full border border-blue-200 rounded-md px-3 py-2 bg-blue-50 focus:ring-2 focus:ring-blue-500">
                      <option value="" disabled>Select Site</option>
                      {sites.map(s => <option key={s.id} value={s.id}>{s.name} ({s.location_details?.city})</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-indigo-600 mb-1">Endpoint B (Site)</label>
                    <select required value={formData.endpoint_b} onChange={e => setFormData({...formData, endpoint_b: e.target.value})} className="w-full border border-indigo-200 rounded-md px-3 py-2 bg-indigo-50 focus:ring-2 focus:ring-blue-500">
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
                    <select value={formData.financials.billing_period} onChange={e => setFormData({...formData, financials: {...formData.financials, billing_period: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option>Monthly</option><option>Quarterly</option><option>Yearly</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Currency</label>
                    <select value={formData.financials.currency} onChange={e => setFormData({...formData, financials: {...formData.financials, currency: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option>USD</option><option>EUR</option><option>GBP</option><option>INR</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Base Cost</label><input type="number" step="0.01" value={formData.financials.base_cost} onChange={e => setFormData({...formData, financials: {...formData.financials, base_cost: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Tax %</label><input type="number" step="0.1" value={formData.financials.tax_percentage} onChange={e => setFormData({...formData, financials: {...formData.financials, tax_percentage: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Other Costs</label><input type="number" step="0.01" value={formData.financials.other_cost} onChange={e => setFormData({...formData, financials: {...formData.financials, other_cost: e.target.value}})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                </div>
              </div>

              {/* Contracts/Commercials */}
              <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm mb-4">
                <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2"><Server size={18} className="text-blue-500"/> 4. Commercial & SOA Documents (Optional)</h4>
                <div className="grid grid-cols-3 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Contract Type</label>
                    <select value={contractData.contract_type} onChange={e => setContractData({...contractData, contract_type: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
                      <option>Fixed</option><option>Month to Month</option>
                    </select>
                  </div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Coupa PO Number</label><input type="text" value={contractData.coupa_number} onChange={e => setContractData({...contractData, coupa_number: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Budget Reference</label><input type="text" value={contractData.budget_reference || ''} onChange={e => setContractData({...contractData, budget_reference: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Start Date</label><input type="date" value={contractData.start_date} onChange={e => setContractData({...contractData, start_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">End Date</label><input type="date" value={contractData.end_date || ''} onChange={e => setContractData({...contractData, end_date: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div><label className="block text-sm font-semibold text-gray-700 mb-1">Spend Remaining</label><input type="number" step="0.01" value={contractData.spend_remaining || ''} onChange={e => setContractData({...contractData, spend_remaining: e.target.value})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500" /></div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Status</label>
                    <select value={contractData.is_active} onChange={e => setContractData({...contractData, is_active: e.target.value === 'true'})} className="w-full border border-gray-300 rounded-md px-3 py-2 bg-gray-50 focus:ring-2 focus:ring-blue-500">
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
