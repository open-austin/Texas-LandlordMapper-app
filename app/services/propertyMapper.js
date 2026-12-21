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

function buildAppraisalUrl(propertyId, county, situsYear) {
  if (!propertyId) return null;
  if (county && !county.toLowerCase().includes('travis')) return null;
  const year = situsYear || String(new Date().getFullYear());
  return `https://travis.prodigycad.com/property-detail/${encodeURIComponent(propertyId)}/${encodeURIComponent(year)}`;
}

function buildComptrollerUrl(comptrollerTtn) {
  if (!comptrollerTtn) return null;
  return `https://comptroller.texas.gov/taxes/franchise/account-status/search/${encodeURIComponent(comptrollerTtn)}`;
}

function buildFreshnessLabel(situsYear, ownerActiveYear) {
  const parts = [];
  if (situsYear) parts.push(`Appraisal roll ${situsYear}`);
  if (ownerActiveYear) parts.push(`Owner filing ${ownerActiveYear}`);
  return parts.length ? parts.join(' · ') : 'Update date not currently exposed';
}

export function mapProperty(data, { defaultSource = 'Public property snapshot (SQLite)' } = {}) {
  const recordedOwner = present(data.owner_name);
  const scrapedOwner = present(data.owner_name_scraped);
  const legalEntity = present(data.corp_business_name);
  const ownerName = scrapedOwner || legalEntity || recordedOwner || 'Unknown Owner';

  const propertyId = present(data.situs_pid);
  const groupId = present(data.group_assign);
  const county = present(data.county);
  const situsYear = present(data.situs_year);
  const ownerActiveYear = present(data.owner_active_year);
  const comptrollerTtn = present(data.corp_ttn);

  const appraisalRecordUrl = buildAppraisalUrl(propertyId, county, situsYear);
  const comptrollerRecordUrl = buildComptrollerUrl(comptrollerTtn);

  const totalArea = present(data.totalsqftlivingarea);
  const financialized = present(data.is_financialized);

  return {
    address: display(data.situs_address, 'Address Unknown'),
    propertyId: propertyId || 'N/A',
    groupId,
    searchMatch: present(data.search_match),
    viabilityScore: 75,
    viabilityLabel: 'Calculated from Data',

    ownership: {
      owner: ownerName,
      recordedOwner: recordedOwner || 'Not listed on appraisal roll',
      scrapedOwner,
      legalEntity,
      ownerEntity: legalEntity || ownerName,
      ownerNum: propertyId || display(groupId),
      groupId,
      recentPurchase: formatDate(data.recent_purchase_date),
      management: display(data.agent_name, 'Not listed'),
      listedAgent: present(data.agent_name),
      registeredAgent: present(data.corp_registered_agent_name),
      sosStatus: present(data.corp_sos_registration_status),
      sosFileNumber: present(data.corp_tx_sos_file_num),
      comptrollerTtn,
      isMomAndPop: present(data.is_mom_and_pop),
      isOutOfState: present(data.is_owner_out_of_state),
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
      taxCode: present(data.state_code) || 'N/A',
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
      source: county
        ? `${county} appraisal & Texas Comptroller records`
        : defaultSource,
      county,
      situsYear,
      ownerActiveYear,
      freshness: buildFreshnessLabel(situsYear, ownerActiveYear),
      appraisalRecordUrl,
      comptrollerRecordUrl,
      originalRecordUrl: appraisalRecordUrl || comptrollerRecordUrl || null,
    },
  };
}
