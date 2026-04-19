import React, { useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./index.css";
import Dashboard from "./pages/Dashboard.jsx";
import ShipmentDetail from "./pages/ShipmentDetail.jsx";
import VaccineSafety from "./pages/VaccineSafety.jsx";
import IntroAnimation from "./components/IntroAnimation.jsx";

function App() {
  const [introComplete, setIntroComplete] = useState(false);

  return (
    <>
      {!introComplete && (
        <IntroAnimation onComplete={() => setIntroComplete(true)} />
      )}
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/shipment/:code" element={<ShipmentDetail />} />
          <Route path="/vaccine-safety" element={<VaccineSafety />} />
        </Routes>
      </BrowserRouter>
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);