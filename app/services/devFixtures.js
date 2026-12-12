export const DEV_FIXTURES = [
  {
    address: 'Example 1200 Cypress Avenue',
    propertyId: 'DEV-TRAVIS-001',
    viabilityScore: 75,
    viabilityLabel: 'Calculated from Data',
    ownership: {
      owner: 'Example Property Owner LLC',
      ownerEntity: 'Example Property Owner LLC',
      ownerNum: 'DEV-GROUP-001',
      recentPurchase: '2018',
      management: 'Example Management Company',
      financials: 'Synthetic development record',
    },
    tenantRisk: {
      evictions: 'Not included in fixture',
      retaliationRisk: 'Not included in fixture',
      lawsuits: 'Not included in fixture',
      rentIncreases: 'Not included in fixture',
    },
    conditions: {
      units: '18',
      yearBuilt: '1986',
      totalArea: '14,400 sqft',
      zoning: 'Residential',
      taxCode: 'Synthetic',
      codeComplaints: 'Not included in fixture',
      inspectionResults: 'Not included in fixture',
    },
    socioEconomic: {
      hhiRank: 'Development fixture',
      rplThemes: 'Development fixture',
    },
    organizing: {
      contacts: '0 leads in CRM',
      affinities: 'None listed',
    },
    provenance: {
      source: 'Synthetic development fixture',
      freshness: 'Not from a live database',
      originalRecordUrl: null,
    },
  },
  {
    address: 'Example 2200 Oakwood Lane',
    propertyId: 'DEV-TRAVIS-002',
    viabilityScore: 75,
    viabilityLabel: 'Calculated from Data',
    ownership: {
      owner: 'Example Oakwood Holdings',
      ownerEntity: 'Oakwood Holdings LLC',
      ownerNum: 'DEV-GROUP-002',
      recentPurchase: '2021',
      management: 'Not Listed',
      financials: 'Synthetic development record',
    },
    tenantRisk: {
      evictions: 'Not included in fixture',
      retaliationRisk: 'Not included in fixture',
      lawsuits: 'Not included in fixture',
      rentIncreases: 'Not included in fixture',
    },
    conditions: {
      units: '8',
      yearBuilt: '1974',
      totalArea: '7,200 sqft',
      zoning: 'Residential',
      taxCode: 'Synthetic',
      codeComplaints: 'Not included in fixture',
      inspectionResults: 'Not included in fixture',
    },
    socioEconomic: {
      hhiRank: 'Development fixture',
      rplThemes: 'Development fixture',
    },
    organizing: {
      contacts: '0 leads in CRM',
      affinities: 'None listed',
    },
    provenance: {
      source: 'Synthetic development fixture',
      freshness: 'Not from a live database',
      originalRecordUrl: null,
    },
  },
];

export function searchDevFixtures(query, mode = 'all') {
  const normalized = query.trim().toLowerCase();

  if (!normalized) return [];

  return DEV_FIXTURES.filter((record) => {
    const haystacks = {
      all: [
        record.address,
        record.propertyId,
        record.ownership.owner,
        record.ownership.ownerEntity,
      ],
      address: [record.address],
      'property-id': [record.propertyId],
      owner: [record.ownership.owner],
      entity: [record.ownership.ownerEntity],
    };

    return (haystacks[mode] || haystacks.all).some((value) =>
      value.toLowerCase().includes(normalized),
    );
  });
}
