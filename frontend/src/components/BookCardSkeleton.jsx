import React from 'react';

const BookCardSkeleton = () => (
  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col animate-pulse">
    <div className="bg-slate-200 h-56 sm:h-64 w-full" />
    <div className="p-3.5 sm:p-4 flex flex-col flex-1 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="h-3 w-16 bg-slate-200 rounded" />
        <div className="h-3 w-10 bg-slate-200 rounded" />
      </div>
      <div className="h-4 w-5/6 bg-slate-200 rounded" />
      <div className="h-4 w-2/3 bg-slate-200 rounded" />
      <div className="h-3 w-1/2 bg-slate-200 rounded" />
      <div className="h-5 w-20 bg-slate-200 rounded" />
      <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between">
        <div className="h-5 w-14 bg-slate-200 rounded" />
        <div className="h-8 w-20 bg-slate-200 rounded-lg" />
      </div>
    </div>
  </div>
);

export default BookCardSkeleton;
