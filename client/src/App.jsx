import React from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import InventoryDashboard from './components/InventoryDashboard'
import MapView from './components/MapView'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<InventoryDashboard />} />
        <Route path="/map" element={<MapView />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
