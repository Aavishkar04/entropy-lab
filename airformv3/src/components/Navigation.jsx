import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getUserData, logout, isAuthenticated } from '../utils/auth';

const Navigation = ({ mode, handleModeSwitch, handleGetStarted }) => {
  const userData = getUserData();
  const authenticated = isAuthenticated();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50">
      <nav
        className="flex w-full max-w-4xl items-center justify-between gap-3 rounded-full border border-white/30 px-3 py-2.5 backdrop-blur-lg transition-colors duration-1000 shadow-lg"
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.4)'
        }}
      >
        {/* Logo */}
        <div className="flex items-center ml-3">
          <Link to="/" className="text-lg font-semibold text-black hidden sm:block">
            Artistic Forms
          </Link>
        </div>

        {/* Navigation Links */}
        <div className="hidden md:flex items-center gap-6">
          <Link to="/create-form" className="text-sm text-black hover:text-gray-700 transition-colors font-medium">
            Create Form
          </Link>
          {authenticated && (
            <Link to="/dashboard" className="text-sm text-black hover:text-gray-700 transition-colors font-medium">
              Dashboard
            </Link>
          )}
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center gap-3">
          {/* Mode Switcher for Form Builder */}
          {mode && (
            <div className="flex items-center bg-gray-100 rounded-full p-1">
              <button
                onClick={() => handleModeSwitch('builder')}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${mode === 'builder'
                  ? 'bg-white text-gray-900 shadow-lg'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-200'
                  }`}
              >
                Builder
              </button>
              <button
                onClick={() => handleModeSwitch('preview')}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${mode === 'preview'
                  ? 'bg-white text-gray-900 shadow-lg'
                  : 'text-gray-700 hover:text-gray-900 hover:bg-gray-200'
                  }`}
              >
                Preview
              </button>
            </div>
          )}

          {authenticated ? (
            <>
              {/* User Greeting */}
              <div className="hidden sm:flex items-center gap-2 text-sm text-black font-medium">
                <span>Hi, {userData?.name}</span>
              </div>
              
              {/* Logout Button */}
              <button
                onClick={handleLogout}
                className="text-sm text-black hover:text-gray-700 transition-colors px-3 py-2 font-medium"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              {/* Get Started Button */}
              {handleGetStarted && (
                <button
                  onClick={handleGetStarted}
                  className="hidden sm:flex items-center justify-center gap-2 bg-gray-100 hover:bg-gray-200 border border-gray-300 text-black px-4 py-2 rounded-full text-sm font-medium transition-all duration-300"
                >
                  Get Started
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </button>
              )}

              {/* Login Link */}
              <Link
                to="/login"
                className="text-sm text-black hover:text-gray-700 transition-colors px-3 py-2 font-medium"
              >
                Login
              </Link>
            </>
          )}

          {/* Mobile Menu Button */}
          <button className="md:hidden text-black p-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default Navigation;