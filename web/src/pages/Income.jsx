import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { incomeAPI } from '../utils/api';
import { Plus, Edit, Trash2, DollarSign } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';

const Income = () => {
  const [incomes, setIncomes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const currentYear = new Date().getFullYear();

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm();

  useEffect(() => {
    fetchIncomes();
  }, []);

  const fetchIncomes = async () => {
    try {
      setLoading(true);
      const response = await incomeAPI.getIncomes(currentYear);
      setIncomes(response.data.incomes);
    } catch (error) {
      console.error('Error fetching incomes:', error);
      toast.error('Failed to load income data');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data) => {
    try {
      if (editingIncome) {
        await incomeAPI.updateIncome(editingIncome.id, data);
        toast.success('Income updated successfully');
      } else {
        await incomeAPI.createIncome({ ...data, year: currentYear });
        toast.success('Income added successfully');
      }
      
      reset();
      setShowForm(false);
      setEditingIncome(null);
      fetchIncomes();
    } catch (error) {
      console.error('Error saving income:', error);
      toast.error('Failed to save income');
    }
  };

  const handleEdit = (income) => {
    setEditingIncome(income);
    setValue('source', income.source);
    setValue('grossAmount', income.gross_amount);
    setValue('taxWithheld', income.tax_withheld);
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this income entry?')) {
      try {
        await incomeAPI.deleteIncome(id);
        toast.success('Income deleted successfully');
        fetchIncomes();
      } catch (error) {
        console.error('Error deleting income:', error);
        toast.error('Failed to delete income');
      }
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const totalIncome = incomes.reduce((sum, income) => sum + parseFloat(income.gross_amount || 0), 0);
  const totalWithheld = incomes.reduce((sum, income) => sum + parseFloat(income.tax_withheld || 0), 0);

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
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Income</h1>
              <p className="mt-2 text-gray-600">Manage your income sources for {currentYear}</p>
            </div>
            <button
              onClick={() => {
                setShowForm(true);
                setEditingIncome(null);
                reset();
              }}
              className="btn btn-primary flex items-center space-x-2"
            >
              <Plus className="h-5 w-5" />
              <span>Add Income</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Income</p>
                <p className="text-2xl font-semibold text-gray-900">{formatCurrency(totalIncome)}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <DollarSign className="h-8 w-8 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Tax Withheld</p>
                <p className="text-2xl font-semibold text-gray-900">{formatCurrency(totalWithheld)}</p>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <DollarSign className="h-8 w-8 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Income Sources</p>
                <p className="text-2xl font-semibold text-gray-900">{incomes.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Income Form */}
        {showForm && (
          <div className="card mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              {editingIncome ? 'Edit Income' : 'Add New Income'}
            </h3>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Income Source
                  </label>
                  <input
                    type="text"
                    {...register('source', { required: 'Income source is required' })}
                    className="input"
                    placeholder="e.g., Salary, Freelance, Investment"
                  />
                  {errors.source && (
                    <p className="mt-1 text-sm text-red-600">{errors.source.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Gross Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('grossAmount', { 
                      required: 'Gross amount is required',
                      min: { value: 0, message: 'Amount must be positive' }
                    })}
                    className="input"
                    placeholder="0.00"
                  />
                  {errors.grossAmount && (
                    <p className="mt-1 text-sm text-red-600">{errors.grossAmount.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tax Withheld
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    {...register('taxWithheld', { 
                      min: { value: 0, message: 'Amount must be positive' }
                    })}
                    className="input"
                    placeholder="0.00"
                  />
                  {errors.taxWithheld && (
                    <p className="mt-1 text-sm text-red-600">{errors.taxWithheld.message}</p>
                  )}
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setEditingIncome(null);
                    reset();
                  }}
                  className="btn btn-outline"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingIncome ? 'Update Income' : 'Add Income'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Income List */}
        <div className="card">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Income Sources</h3>
          {incomes.length === 0 ? (
            <div className="text-center py-8">
              <DollarSign className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No income sources recorded yet</p>
              <p className="text-sm text-gray-400 mt-1">Add your first income source to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Source
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Gross Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Tax Withheld
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Net Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {incomes.map((income) => (
                    <tr key={income.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {income.source}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(income.gross_amount)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(income.tax_withheld)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatCurrency(income.gross_amount - income.tax_withheld)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleEdit(income)}
                            className="text-primary-600 hover:text-primary-900"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(income.id)}
                            className="text-red-600 hover:text-red-900"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Income;
