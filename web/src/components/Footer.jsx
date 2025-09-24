import React from 'react';
import { Calculator, Heart } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-white border-t border-gray-200">
      <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div className="flex items-center space-x-2 text-gray-600">
            <Calculator className="h-5 w-5" />
            <span className="text-sm">© 2024 TaxAI. All rights reserved.</span>
          </div>
          
          <div className="flex items-center space-x-1 text-gray-500 text-sm mt-2 md:mt-0">
            <span>Made with</span>
            <Heart className="h-4 w-4 text-red-500" />
            <span>for better tax management</span>
          </div>
        </div>
        
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-xs text-gray-500 text-center">
            TaxAI is for educational purposes only. Please consult with a qualified tax professional 
            for specific tax advice and filing requirements.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
