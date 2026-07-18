import React from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import InventoryDashboard from './components/InventoryDashboard'
import MapView from './components/MapView'
import AdminPortal from './components/AdminPortal'
import OrderTrack from './components/OrderTrack'
import InvoiceDashboard from './components/InvoiceDashboard'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<InventoryDashboard />} />
        <Route path="/map" element={<MapView />} />
        <Route path="/orders" element={<OrderTrack />} />
        <Route path="/invoices" element={<InvoiceDashboard />} />
        <Route path="/admin" element={<AdminPortal />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

