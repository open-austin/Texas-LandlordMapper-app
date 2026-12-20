import React from 'react';

export function meta() {
  return [
    { title: 'About Texas LandlordMapper' },
    { name: 'description', content: 'Partnership between Greater Austin Tenants Organizers (GATO) and Open Austin' },
  ];
}

export default function AboutUs() {
  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold text-blue-800 mb-4">About Texas LandlordMapper</h1>
      <p className="text-lg text-gray-700 leading-relaxed mb-6">
        Texas LandlordMapper is a partnership between{' '}
        <a
          href="https://greateraustintenants.org/"
          target="_blank"
          rel="noreferrer"
          className="text-blue-700 underline hover:text-blue-800"
        >
          Greater Austin Tenants Organizers (GATO)
        </a>{' '}
        and{' '}
        <a
          href="https://www.open-austin.org/"
          target="_blank"
          rel="noreferrer"
          className="text-blue-700 underline hover:text-blue-800"
        >
          Open Austin
        </a>
        . We help tenant organizers and community researchers connect appraisal records, entity filings, and linked properties in one place.
      </p>
      <div className="bg-blue-50 p-6 rounded-lg border border-blue-100">
        <h2 className="text-xl font-semibold text-blue-700 mb-2">Our Mission</h2>
        <p className="text-gray-600">
          To make property ownership records transparent and verifiable for tenant organizing across Texas, starting in Austin and Travis County.
        </p>
      </div>
    </div>
  );
}
