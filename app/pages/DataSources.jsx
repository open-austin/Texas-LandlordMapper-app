import React from 'react';
import { Database, FileSpreadsheet, ShieldAlert, ExternalLink } from 'lucide-react';

export default function DataSources() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-12 sm:px-6 lg:px-8">
      {/* Page Header */}
      <div className="text-center mb-12">
        <h1 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
          Data Sources &amp; Methodology
        </h1>
        <p className="mt-4 text-lg text-gray-500 max-w-2xl mx-auto">
          Transparency is at the core of Texas LandlordMapper. Here is where our data comes from and how we process it.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {/* Source 1 */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
            <Database className="w-6 h-6 text-blue-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Parcels &amp; Appraisal Data</h3>
          <p className="text-gray-600 mb-4">
            County appraisal district property rolls (starting with Travis County Appraisal District), including street addresses, parcel IDs, year built, living area, and state land codes.
          </p>
          <div className="text-sm text-gray-500">
            <span className="font-semibold">Update Cadence:</span> Batch pipeline snapshots
          </div>
        </div>

        {/* Source 2 */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition">
          <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
            <FileSpreadsheet className="w-6 h-6 text-green-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Ownership &amp; Entity Filings</h3>
          <p className="text-gray-600 mb-4">
            Public Texas Comptroller franchise tax and Secretary of State filings paired with appraisal owner records, plus Census/CDC area context (HHI and Social Vulnerability Index).
          </p>
          <div className="text-sm text-gray-500">
            <span className="font-semibold">Source:</span> County &amp; Texas State Public Records
          </div>
        </div>

        {/* Disclaimer */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition md:col-span-2 lg:col-span-1">
          <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mb-4">
            <ShieldAlert className="w-6 h-6 text-orange-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">Data Accuracy</h3>
          <p className="text-gray-600 mb-4">
            Unit counts and landlord groups are derived heuristics, and ownership filings can lag or change. Always verify against original county and Comptroller records before acting.
          </p>
          <a
            href="https://github.com/open-austin/Texas-LandlordMapper-app/issues"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center text-blue-600 hover:underline font-medium"
          >
            Report an error on GitHub <ExternalLink className="w-4 h-4 ml-1" />
          </a>
        </div>
      </div>

      {/* Tech Stack Section */}
      <div className="mt-16 bg-gray-50 rounded-2xl p-8 border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Our Technology</h2>
        <div className="prose prose-blue max-w-none text-gray-600">
          <p>
            Texas LandlordMapper aggregates public county appraisal district records and Texas business/tax filings into periodic static property snapshots served directly inside the browser app (with an optional HTTP API adapter for local or backend deployments).
          </p>
          <p className="mt-4">
            Data processing normalizes street addresses (e.g., &quot;Street&quot; to &quot;St&quot;) and clusters properties with shared mailing addresses, registered agents, and entity links into derived landlord groups.
          </p>
        </div>
      </div>
    </div>
  );
}
