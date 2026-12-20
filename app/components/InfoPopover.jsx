import React, { useEffect, useId, useRef, useState } from 'react';
import { Info, X } from 'lucide-react';

export default function InfoPopover({ label, text, align = 'left' }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return undefined;

    function handlePointerDown(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!text) return null;

  const positionClass = align === 'right' ? 'right-0' : 'left-0';

  return (
    <span ref={containerRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((previous) => !previous);
        }}
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        aria-label={`More information about ${label}`}
        className="inline-flex items-center justify-center rounded-full p-0.5 text-gray-400 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-400 transition"
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label={label}
          className={`absolute ${positionClass} top-full mt-2 z-40 w-64 sm:w-72 rounded-lg border border-gray-200 bg-white p-3 text-left text-xs font-normal normal-case tracking-normal text-gray-700 shadow-lg`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="font-semibold text-gray-900">{label}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={`Close ${label} details`}
              className="rounded p-0.5 text-gray-400 hover:text-gray-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="mt-1.5 leading-relaxed text-gray-600">{text}</p>
        </div>
      )}
    </span>
  );
}
