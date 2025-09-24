import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '../utils/api';
import { formatCurrency } from '../utils/helpers';
import { Plus, Edit, Trash2, DollarSign } from 'lucide-react';
import toast from 'react-hot-toast';
import LoadingSpinner from './LoadingSpinner';

function Income() {
  const [incomes, setIncomes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm();

  useEffect(() => {
    fetchIncomes();
  }, []);

  const fetchIncomes = async () => {
    try {
      setIsLoading(true);
      const response = await api.get('/incomes');
      setIncomes(response.data.incomes || []);
    } catch (error) {
      console.error('Error fetching incomes:', error);
      toast.error('Failed to load income data');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data) => {
    try {
      setIsSubmitting(true);
      
      if (editingIncome) {
        await api.put(`/incomes/${editingIncome.id}`, data);
        toast.success('Income updated successfully');
      } else {
        await api.post('/incomes', data);
        toast.success('Income added successfully');
      }
      
      reset();
      setEditingIncome(null);
      setShowForm(false);
      fetchIncomes();
    } catch (error) {
      console.error('Error saving income:', error);
      toast.error('Failed to save income');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (income) => {
    setEditingIncome(income);
    reset({
      year: income.year,
      source: income.source,
      grossAmount: income.gross_amount,
      taxWithheld: income.tax_withheld || 0
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this income source?')) {
      return;
    }

    try {
      await api.delete(`/incomes/${id}`);
      toast.success('Income deleted successfully');
      fetchIncomes();
    } catch (error) {
      console.error('Error deleting income:', error);
      toast.error('Failed to delete income');
    }
  };

  const handleCancel = () => {
    reset();
    setEditingIncome(null);
    setShowForm(false);
  };

  if (isLoading) {
    return (
      <div className="p-8">
        <LoadingSpinner size="lg" className="mx-auto" />
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Income Sources</h2>
          <p className="text-gray-600">Manage your income sources and tax withholdings</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="btn btn-primary flex items-center"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Income
        </button>
      </div>

      {/* Add/Edit Form */}
      {showForm && (
        <div className="card mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            {editingIncome ? 'Edit Income Source' : 'Add New Income Source'}
          </h3>
          
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Tax Year</label>
                <input
                  type="number"
                  className={`input ${errors.year ? 'input-error' : ''}`}
                  {...register('year', {
                    required: 'Year is required',
                    min: { value: 2020, message: 'Year must be 2020 or later' },
                    max: { value: 2030, message: 'Year must be 2030 or earlier' }
                  })}
                />
                {errors.year && (
                  <p className="form-error">{errors.year.message}</p>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Income Source</label>
                <input
                  type="text"
                  className={`input ${errors.source ? 'input-error' : ''}`}
                  placeholder="e.g., Salary, Freelance, Investment"
                  {...register('source', {
                    required: 'Income source is required',
                    maxLength: { value: 255, message: 'Source name too long' }
                  })}
                />
                {errors.source && (
                  <p className="form-error">{errors.source.message}</p>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Gross Amount</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={`input pl-10 ${errors.grossAmount ? 'input-error' : ''}`}
                    placeholder="0.00"
                    {...register('grossAmount', {
                      required: 'Gross amount is required',
                      min: { value: 0, message: 'Amount must be positive' }
                    })}
                  />
                </div>
                {errors.grossAmount && (
                  <p className="form-error">{errors.grossAmount.message}</p>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Tax Withheld (Optional)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={`input pl-10 ${errors.taxWithheld ? 'input-error' : ''}`}
                    placeholder="0.00"
                    {...register('taxWithheld', {
                      min: { value: 0, message: 'Amount must be positive' }
                    })}
                  />
                </div>
                {errors.taxWithheld && (
                  <p className="form-error">{errors.taxWithheld.message}</p>
                )}
              </div>
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={handleCancel}
                className="btn btn-outline"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-primary"
              >
                {isSubmitting ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  editingIncome ? 'Update Income' : 'Add Income'
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Income List */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Your Income Sources</h3>
        
        {incomes.length === 0 ? (
          <div className="text-center py-8">
            <DollarSign className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">No income sources added yet</p>
            <p className="text-sm text-gray-400">Click "Add Income" to get started</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Year
                  </th>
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
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {incomes.map((income) => (
                  <tr key={income.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {income.year}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {income.source}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatCurrency(income.gross_amount)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatCurrency(income.tax_withheld || 0)}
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
  );
}

export default Income;
