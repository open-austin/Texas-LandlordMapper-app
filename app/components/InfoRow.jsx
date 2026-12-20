import React from 'react';
import InfoPopover from './InfoPopover';

export default function InfoRow({ label, hint, children, className = '' }) {
  return (
    <div
      className={`grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-1 sm:gap-6 items-baseline py-3.5 border-b border-gray-100 last:border-0 ${className}`}
    >
      <div className="flex items-center gap-1.5 text-left">
        <span className="text-gray-500 text-xs font-semibold uppercase tracking-wide">
          {label}
        </span>
        {hint && <InfoPopover label={label} text={hint} />}
      </div>
      <div className="text-gray-900 font-medium text-base text-left break-words">
        {children}
      </div>
    </div>
  );
}
