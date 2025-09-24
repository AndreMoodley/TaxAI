import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Dashboard from '../components/Dashboard';
import Income from '../components/Income';
import Deductions from '../components/Deductions';
import Dependents from '../components/Dependents';
import Documents from '../components/Documents';
import TaxEstimator from '../components/TaxEstimator';
import FilingHistory from '../components/FilingHistory';
import Reports from '../components/Reports';
import Settings from '../components/Settings';
import Assistant from '../components/Assistant';

const tabs = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'income', label: 'Income', icon: '💰' },
  { id: 'deductions', label: 'Deductions & Credits', icon: '📝' },
  { id: 'dependents', label: 'Dependents', icon: '👨‍👩‍👧‍👦' },
  { id: 'documents', label: 'Documents', icon: '📄' },
  { id: 'estimator', label: 'Tax Estimator', icon: '🧮' },
  { id: 'history', label: 'Filing History', icon: '📋' },
  { id: 'reports', label: 'Reports', icon: '📈' },
  { id: 'settings', label: 'Settings & Security', icon: '⚙️' },
  { id: 'assistant', label: 'AI Assistant', icon: '🤖' }
];

function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const { user } = useAuth();

  const renderTabContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'income':
        return <Income />;
      case 'deductions':
        return <Deductions />;
      case 'dependents':
        return <Dependents />;
      case 'documents':
        return <Documents />;
      case 'estimator':
        return <TaxEstimator />;
      case 'history':
        return <FilingHistory />;
      case 'reports':
        return <Reports />;
      case 'settings':
        return <Settings />;
      case 'assistant':
        return <Assistant />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome back, {user?.fullName}!
          </h1>
          <p className="mt-2 text-gray-600">
            Manage your taxes efficiently with TaxAI's smart tools and AI assistance.
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="mb-8">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <span className="mr-2">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {renderTabContent()}
        </div>
      </div>
    </div>
  );
}

export default Home;