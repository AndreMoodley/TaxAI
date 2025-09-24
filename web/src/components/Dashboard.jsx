import React, { useState, useEffect } from 'react';
import { api } from '../utils/api';
import { formatCurrency } from '../utils/helpers';
import { TrendingUp, TrendingDown, DollarSign, FileText, AlertCircle } from 'lucide-react';
import LoadingSpinner from './LoadingSpinner';

function Dashboard() {
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setIsLoading(true);
      const currentYear = new Date().getFullYear();
      
      // Fetch incomes, deductions, and latest tax estimate
      const [incomesRes, deductionsRes, estimateRes] = await Promise.all([
        api.get(`/incomes?year=${currentYear}`),
        api.get(`/deductions?year=${currentYear}`),
        api.post('/estimate', { year: currentYear })
      ]);

      const incomes = incomesRes.data.incomes || [];
      const deductions = deductionsRes.data.deductions || [];
      const estimate = estimateRes.data;

      // Calculate totals
      const totalIncome = incomes.reduce((sum, income) => sum + parseFloat(income.gross_amount), 0);
      const totalDeductions = deductions.reduce((sum, deduction) => sum + parseFloat(deduction.amount), 0);
      const totalWithheld = incomes.reduce((sum, income) => sum + parseFloat(income.tax_withheld || 0), 0);

      setDashboardData({
        totalIncome,
        totalDeductions,
        totalWithheld,
        estimate,
        incomes,
        deductions,
        year: currentYear
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setError('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <LoadingSpinner size="lg" className="mx-auto" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Error</h3>
              <p className="mt-1 text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const { totalIncome, totalDeductions, totalWithheld, estimate, year } = dashboardData;

  return (
    <div className="p-8">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Tax Year {year} Overview</h2>
        <p className="text-gray-600">Your financial summary and tax estimate</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DollarSign className="h-8 w-8 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Income</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalIncome)}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <FileText className="h-8 w-8 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Deductions</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalDeductions)}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Tax Withheld</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalWithheld)}</p>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              {estimate?.summary?.isRefund ? (
                <TrendingDown className="h-8 w-8 text-green-600" />
              ) : (
                <TrendingUp className="h-8 w-8 text-red-600" />
              )}
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">
                {estimate?.summary?.isRefund ? 'Refund Due' : 'Amount Due'}
              </p>
              <p className={`text-2xl font-bold ${
                estimate?.summary?.isRefund ? 'text-green-600' : 'text-red-600'
              }`}>
                {formatCurrency(Math.abs(parseFloat(estimate?.summary?.refundOrDue || 0)))}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tax Estimate Summary */}
      {estimate && estimate.success && (
        <div className="card mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Tax Calculation Summary</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-medium text-gray-700 mb-3">Income & Deductions</h4>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Income:</span>
                  <span className="font-medium">{formatCurrency(estimate.summary.totalIncome)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Taxable Income:</span>
                  <span className="font-medium">{formatCurrency(estimate.summary.taxableIncome)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Tax Liability:</span>
                  <span className="font-medium">{formatCurrency(estimate.summary.taxLiability)}</span>
                </div>
              </div>
            </div>
            <div>
              <h4 className="font-medium text-gray-700 mb-3">Final Result</h4>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Tax Withheld:</span>
                  <span className="font-medium">{formatCurrency(estimate.summary.totalWithheld)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-gray-600 font-medium">
                    {estimate.summary.isRefund ? 'Refund Due:' : 'Amount Due:'}
                  </span>
                  <span className={`font-bold ${
                    estimate.summary.isRefund ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(estimate.summary.refundOrDue)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button className="btn btn-primary">
            Add Income Source
          </button>
          <button className="btn btn-secondary">
            Add Deduction
          </button>
          <button className="btn btn-outline">
            Run Tax Estimate
          </button>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
