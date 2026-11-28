import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import VisitorUpload from "./pages/VisitorUpload";
import Slideshow from "./pages/Slideshow";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/visit" element={<VisitorUpload />} />
        <Route path="/display" element={<Slideshow />} />
        <Route path="/" element={<Navigate to="/visit" replace />} />
        <Route path="*" element={<Navigate to="/visit" replace />} />
      </Routes>
    </BrowserRouter>
  );
}