import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './Pagination.css';

const Pagination = ({ pagination, onPageChange }) => {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages, total, limit } = pagination;

  const handlePrev = () => {
    if (page > 1) onPageChange(page - 1);
  };

  const handleNext = () => {
    if (page < totalPages) onPageChange(page + 1);
  };

  return (
    <div className="pagination-container">
      <div className="pagination-info">
        Showing <span>{(page - 1) * limit + 1}</span> to <span>{Math.min(page * limit, total)}</span> of <span>{total}</span> results
      </div>
      <div className="pagination-controls">
        <button 
          className="pagination-btn" 
          onClick={handlePrev} 
          disabled={page === 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={18} />
          <span>Previous</span>
        </button>
        
        <div className="pagination-pages">
          <span className="current-page">{page}</span>
          <span className="page-separator">of</span>
          <span className="total-pages">{totalPages}</span>
        </div>

        <button 
          className="pagination-btn" 
          onClick={handleNext} 
          disabled={page === totalPages}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
