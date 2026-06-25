import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import Navbar from "./components/Navbar";
import Dashboard from "./pages/Dashboard";
import ModeSelection from "./pages/ModeSelection";
import SinglePipeline from "./pages/SinglePipeline";
import BatchProcessing from "./pages/BatchProcessing";
import HumanReview from "./pages/HumanReview";
import MeasurementComparison from "./pages/MeasurementComparison";
import ValidationMatrix from "./pages/ValidationMatrix";
import PlatformCriteria from "./pages/PlatformCriteria";
import MasterImageGeneration from "./pages/MasterImageGeneration";
import OrchestratorAgent from "./pages/OrchestratorAgent";
import StorageVersioning from "./pages/StorageVersioning";
import Configuration from "./pages/Configuration";

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex flex-col h-screen overflow-hidden" style={{ background: "#F8FAFC" }}>
        <Navbar />
        <main className="flex-1 overflow-y-auto min-h-0">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/jobs" element={<ModeSelection />} />
            <Route path="/jobs/new/single" element={<SinglePipeline />} />
            <Route path="/jobs/new/batch" element={<BatchProcessing />} />
            <Route path="/jobs/:id/review" element={<HumanReview />} />
            <Route path="/jobs/:id/measurement" element={<MeasurementComparison />} />
            <Route path="/sku-master" element={<ValidationMatrix />} />
            <Route path="/validation-sets" element={<PlatformCriteria />} />
            <Route path="/reports" element={<Dashboard />} />
            <Route path="/master-images/generate" element={<MasterImageGeneration />} />
            <Route path="/orchestrator" element={<OrchestratorAgent />} />
            <Route path="/storage" element={<StorageVersioning />} />
            <Route path="/configuration" element={<Configuration />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
