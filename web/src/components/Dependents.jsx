import React from 'react';
import { Users } from 'lucide-react';

function Dependents() {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Dependents</h2>
        <p className="text-gray-600">Manage your dependent information</p>
      </div>
      
      <div className="card">
        <div className="text-center py-12">
          <Users className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Dependents Coming Soon</h3>
          <p className="text-gray-500">This feature is under development and will be available soon.</p>
        </div>
      </div>
    </div>
  );
}

export default Dependents;
