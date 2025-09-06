import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './hooks/useAuth';
import { ChatProvider } from './contexts/ChatContext';
import { PhoneInput } from './components/auth/PhoneInput';
import { OTPVerification } from './components/auth/OTPVerification';
import ChatPage from './pages/ChatPage';

type AuthStep = 'phone' | 'otp';

const AuthFlow: React.FC = () => {
  const [step, setStep] = useState<AuthStep>('phone');
  const [phone, setPhone] = useState('');
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated && user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Welcome to Chat, {user.name}!
          </h1>
          <p className="text-gray-600 mb-8">
            Your phone: {user.phone}
          </p>
          <div className="space-y-4">
            <button
              onClick={() => navigate('/chat')}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
            >
              Go to Chat
            </button>
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="bg-gray-600 text-white px-6 py-2 rounded-lg hover:bg-gray-700 ml-4"
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handlePhoneSubmit = (submittedPhone: string) => {
    setPhone(submittedPhone);
    setStep('otp');
  };

  const handleOTPBack = () => {
    setStep('phone');
  };

  const handleOTPComplete = () => {
    navigate('/chat');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h1 className="text-center text-3xl font-bold text-gray-900">
            Chat App
          </h1>
          <p className="mt-2 text-center text-sm text-gray-600">
            Sign in to start chatting
          </p>
        </div>

        <div className="bg-white py-8 px-4 shadow-lg rounded-lg sm:px-10">
          {step === 'phone' && (
            <PhoneInput onPhoneSubmit={handlePhoneSubmit} />
          )}
          {step === 'otp' && (
            <OTPVerification
              phone={phone}
              onBack={handleOTPBack}
              onSuccess={handleOTPComplete}
            />
          )}
        </div>
      </div>
    </div>
  );
};

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }
  
  return isAuthenticated ? <>{children}</> : <Navigate to="/" />;
};

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<AuthFlow />} />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatProvider>
                  <ChatPage />
                </ChatProvider>
              </ProtectedRoute>
            }
          />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
