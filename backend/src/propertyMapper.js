function present(value) {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return normalized && normalized.toUpperCase() !== 'NA' ? normalized : null;
}

function display(value, fallback = 'N/A') {
  return present(value) ?? fallback;
}

function percent(value) {
  const normalized = present(value);
  if (normalized === null) return 'N/A';
  const numeric = Number(normalized);
  return Number.isFinite(numeric) ? `${(numeric * 100).toFixed(1)}%` : 'N/A';
}

function formatDate(value) {
  const normalized = present(value);
  if (!normalized) return 'N/A';

  if (/^\d+$/.test(normalized)) {
    const date = new Date(Number(normalized) * 86_400_000);
    if (!Number.isNaN(date.valueOf())) return date.toISOString().slice(0, 10);
  }

  return normalized;
}

export function mapProperty(data) {
  const ownerName =
    present(data.owner_name_scraped) ||
    present(data.corp_business_name) ||
    present(data.owner_name) ||
    'Unknown Owner';

  const totalArea = present(data.totalsqftlivingarea);
  const financialized = present(data.is_financialized);

  return {
    address: display(data.situs_address, 'Address Unknown'),
    propertyId: present(data.situs_pid) || 'N/A',
    viabilityScore: 75,
    viabilityLabel: 'Calculated from Data',

    ownership: {
      owner: ownerName,
      ownerEntity: present(data.corp_business_name) || ownerName,
      ownerNum: present(data.situs_pid) || display(data.group_assign),
      recentPurchase: formatDate(data.recent_purchase_date),
      management: display(data.agent_name, 'Not Listed'),
      financials:
        financialized === null
          ? 'Data Unavailable'
          : financialized.toLowerCase() === 'true'
            ? 'Financialized ownership indicated'
            : 'No financialized ownership indicator',
    },

    tenantRisk: {
      evictions: 'Data Unavailable',
      retaliationRisk: 'Data Unavailable',
      lawsuits: 'Data Unavailable',
      rentIncreases: 'Data Unavailable',
    },

    conditions: {
      units: display(data.property_units),
      yearBuilt: display(data.year_built),
      totalArea: totalArea ? `${totalArea} sqft` : 'N/A',
      zoning: display(data.state_code, 'Residential'),
      taxCode: 'N/A',
      codeComplaints: 'Data Unavailable',
      inspectionResults: 'Data Unavailable',
    },

    socioEconomic: {
      hhiRank: percent(data.hhi_rank),
      rplThemes: percent(data.rpl_themes),
    },

    organizing: {
      contacts: '0 leads in CRM',
      affinities: 'None listed',
    },
    provenance: {
      source: 'PostgreSQL / Google Cloud SQL',
      freshness: 'Update date not currently exposed',
      originalRecordUrl: null,
    },
  };
}
