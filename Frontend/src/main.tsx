import { createRoot } from "react-dom/client";
import App from "./App/App.tsx";
import Login from "./App/views/LoginView.tsx";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { GameProvider } from "./Context/GameContext.tsx";
import { AuthProvider } from "./Context/AuthContext.tsx";
import VerifyEmail from "./App/views/VerifyEmailView.tsx";
import Register from "./App/views/RegisterView.tsx";
import "./styles/index.css";

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <AuthProvider>
      <GameProvider>
          <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/app" element={<App />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          </Routes>
      </GameProvider>
    </AuthProvider>
  </BrowserRouter>
);
  