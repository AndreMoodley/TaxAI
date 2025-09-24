import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { estimateAPI } from '../utils/api';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Receipt, 
  Users, 
  Calculator,
  AlertCircle,
  CheckCircle,
  Info
} from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardSummary();
  }, []);

  const fetchDashboardSummary = async () => {
    try {
      setLoading(true);
      const response = await estimateAPI.getDashboardSummary();
      setSummary(response.data.summary);
    } catch (error) {
      console.error('Error fetching dashboard summary:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount || 0);
  };

  const getTaxStatusColor = (amount) => {
    if (amount > 0) return 'text-green-600';
    if (amount < 0) return 'text-red-600';
    return 'text-gray-600';
  };

  const getTaxStatusIcon = (amount) => {
    if (amount > 0) return <TrendingUp className="h-5 w-5" />;
    if (amount < 0) return <TrendingDown className="h-5 w-5" />;
    return <Info className="h-5 w-5" />;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-2 text-gray-600">
            Your tax overview for {summary?.year || new Date().getFullYear()}
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Income</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatCurrency(summary?.totalIncome)}
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Receipt className="h-8 w-8 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Deductions</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatCurrency(summary?.totalDeductions)}
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Users className="h-8 w-8 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Dependents</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {summary?.dependentCount || 0}
                </p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Calculator className="h-8 w-8 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Tax Withheld</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {formatCurrency(summary?.totalWithheld)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Tax Status */}
        {summary?.latestFiling && (
          <div className="card mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Tax Status</h3>
            <div className="bg-gray-50 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-gray-500">Refund/Amount Due</h4>
                  <p className={`text-3xl font-bold ${getTaxStatusColor(summary.latestFiling.refund_or_amount_due)}`}>
                    {formatCurrency(summary.latestFiling.refund_or_amount_due)}
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    {summary.latestFiling.refund_or_amount_due > 0 ? 'Refund' : 'Amount Due'}
                  </p>
                </div>
                <div className="text-right">
                  <div className={`flex items-center justify-end ${getTaxStatusColor(summary.latestFiling.refund_or_amount_due)}`}>
                    {getTaxStatusIcon(summary.latestFiling.refund_or_amount_due)}
                  </div>
                  <p className="text-sm text-gray-500 mt-2">
                    Last calculated: {new Date(summary.latestFiling.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Estimate */}
        {summary?.quickEstimate && !summary?.latestFiling && (
          <div className="card mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Estimate</h3>
            <div className="bg-blue-50 rounded-lg p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-blue-900">Estimated Tax Liability</h4>
                  <p className="text-3xl font-bold text-blue-900">
                    {formatCurrency(summary.quickEstimate.taxLiability)}
                  </p>
                  <p className="text-sm text-blue-700 mt-1">
                    Based on current data
                  </p>
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end text-blue-600">
                    <Calculator className="h-5 w-5" />
                  </div>
                  <p className="text-sm text-blue-700 mt-2">
                    Run full calculation for details
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Alerts and Recommendations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Alerts */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Alerts</h3>
            <div className="space-y-3">
              {summary?.totalIncome === 0 && (
                <div className="flex items-start p-3 bg-yellow-50 rounded-lg">
                  <AlertCircle className="h-5 w-5 text-yellow-500 mr-3 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-yellow-900">No Income Recorded</p>
                    <p className="text-sm text-yellow-700">Add your income sources to get started with tax calculations.</p>
                  </div>
                </div>
              )}
              
              {summary?.totalDeductions === 0 && summary?.totalIncome > 0 && (
                <div className="flex items-start p-3 bg-blue-50 rounded-lg">
                  <Info className="h-5 w-5 text-blue-500 mr-3 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-blue-900">Consider Deductions</p>
                    <p className="text-sm text-blue-700">You may be eligible for deductions that could reduce your tax liability.</p>
                  </div>
                </div>
              )}

              {summary?.latestFiling && (
                <div className="flex items-start p-3 bg-green-50 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-500 mr-3 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-green-900">Tax Calculation Complete</p>
                    <p className="text-sm text-green-700">Your tax calculation is up to date.</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recommendations */}
          <div className="card">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Recommendations</h3>
            <div className="space-y-3">
              <div className="p-3 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-900">Upload Documents</h4>
                <p className="text-sm text-gray-600">Upload receipts and tax forms for better record keeping.</p>
              </div>
              
              <div className="p-3 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-900">Review Dependents</h4>
                <p className="text-sm text-gray-600">Make sure all dependents are accurately recorded.</p>
              </div>
              
              <div className="p-3 bg-gray-50 rounded-lg">
                <h4 className="text-sm font-medium text-gray-900">Use AI Assistant</h4>
                <p className="text-sm text-gray-600">Get help with tax questions and explanations.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
