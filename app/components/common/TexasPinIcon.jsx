import React from 'react';

export default function TexasPinIcon({ className = 'w-8 h-8' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Texas outline tapering to a map-pin tip */}
      <path
        d="M8.5 2.2H13V6L17.2 6.5L20.6 7.6L21.1 10.8L19.6 13.6L16.7 15.8L14.2 19.5L11.8 17.6L10.5 15.4L8.6 14.5L7.1 16L5 14L2.5 11.2H8.5V2.2Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Central Texas map-pin circle */}
      <circle
        cx="13.6"
        cy="11.4"
        r="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      {/* Open placement ring beneath the bottom tip */}
      <path
        d="M10.5 19C7.9 19.5 6.8 20.5 8.1 21.5C9.7 22.6 14 22.8 17.4 22.2C20.2 21.7 21.1 20.5 19.6 19.5C19 19.1 18.4 19 17.9 19"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
