import React, { useState } from 'react';
import { api } from '../utils/api';
import { formatCurrency } from '../utils/helpers';
import { Calculator, TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';
import LoadingSpinner from './LoadingSpinner';

function TaxEstimator() {
  const [estimate, setEstimate] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());

  const calculateTax = async () => {
    try {
      setIsLoading(true);
      const response = await api.post('/estimate', { year });
      setEstimate(response.data);
      
      if (response.data.success) {
        toast.success('Tax calculation completed successfully!');
      } else {
        toast.error(response.data.error || 'Tax calculation failed');
      }
    } catch (error) {
      console.error('Error calculating tax:', error);
      toast.error('Failed to calculate tax estimate');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-8">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Tax Estimator</h2>
        <p className="text-gray-600">Calculate your tax liability based on your income and deductions</p>
      </div>

      {/* Calculator Controls */}
      <div className="card mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div>
              <label className="form-label">Tax Year</label>
              <select
                value={year}
                onChange={(e) => setYear(parseInt(e.target.value))}
                className="input"
              >
                <option value={2023}>2023</option>
                <option value={2024}>2024</option>
                <option value={2025}>2025</option>
              </select>
            </div>
          </div>
          <button
            onClick={calculateTax}
            disabled={isLoading}
            className="btn btn-primary flex items-center"
          >
            {isLoading ? (
              <LoadingSpinner size="sm" />
            ) : (
              <>
                <Calculator className="h-4 w-4 mr-2" />
                Calculate Tax
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results */}
      {estimate && estimate.success && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="card">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <DollarSign className="h-8 w-8 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Total Income</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(estimate.summary.totalIncome)}
                  </p>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <TrendingUp className="h-8 w-8 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">Taxable Income</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(estimate.summary.taxableIncome)}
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
                  <p className="text-sm font-medium text-gray-500">Tax Liability</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(estimate.summary.taxLiability)}
                  </p>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  {estimate.summary.isRefund ? (
                    <TrendingDown className="h-8 w-8 text-green-600" />
                  ) : (
                    <TrendingUp className="h-8 w-8 text-red-600" />
                  )}
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500">
                    {estimate.summary.isRefund ? 'Refund Due' : 'Amount Due'}
                  </p>
                  <p className={`text-2xl font-bold ${
                    estimate.summary.isRefund ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(estimate.summary.refundOrDue)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Breakdown */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Tax Calculation Breakdown</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-medium text-gray-700 mb-3">Income & Deductions</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Income:</span>
                    <span className="font-medium">{formatCurrency(estimate.breakdown.totalIncome)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Deductions:</span>
                    <span className="font-medium">{formatCurrency(estimate.breakdown.totalDeductions)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Standard Deduction:</span>
                    <span className="font-medium">{formatCurrency(estimate.breakdown.standardDeduction)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="text-gray-600 font-medium">Taxable Income:</span>
                    <span className="font-bold">{formatCurrency(estimate.breakdown.taxableIncome)}</span>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium text-gray-700 mb-3">Tax Calculation</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Tax Liability:</span>
                    <span className="font-medium">{formatCurrency(estimate.breakdown.taxLiability)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Tax Withheld:</span>
                    <span className="font-medium">{formatCurrency(estimate.breakdown.totalWithheld)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2">
                    <span className="text-gray-600 font-medium">
                      {estimate.breakdown.refundOrDue > 0 ? 'Refund Due:' : 'Amount Due:'}
                    </span>
                    <span className={`font-bold ${
                      estimate.breakdown.refundOrDue > 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {formatCurrency(estimate.breakdown.refundOrDue)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tax Brackets */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Tax Brackets Applied</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Bracket
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Rate
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Income Range
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {estimate.breakdown.brackets.map((bracket, index) => (
                    <tr key={index} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {index + 1}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {bracket.ratePercent}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(bracket.min)} - {bracket.max ? formatCurrency(bracket.max) : '∞'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {estimate && !estimate.success && (
        <div className="card">
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <h3 className="text-sm font-medium text-red-800">Calculation Error</h3>
            <p className="mt-1 text-sm text-red-700">{estimate.error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default TaxEstimator;
