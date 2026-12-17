import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Videos from './pages/Videos';
import Music from './pages/Music';
import Images from './pages/Images';
import CameraCapture from './pages/CameraCapture';
import ImageDetail from './pages/ImageDetail';
import Settings from './pages/Settings';
import LocationHistory from './pages/LocationHistory';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="app-shell">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/videos" element={<ProtectedRoute><Videos /></ProtectedRoute>} />
              <Route path="/music" element={<ProtectedRoute><Music /></ProtectedRoute>} />
              <Route path="/images" element={<ProtectedRoute><Images /></ProtectedRoute>} />
              <Route path="/camera" element={<ProtectedRoute><CameraCapture /></ProtectedRoute>} />
              <Route path="/image/:id" element={<ProtectedRoute><ImageDetail /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
              <Route path="/location-history" element={<ProtectedRoute><LocationHistory /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/videos" replace />} />
            </Routes>
          </div>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
