import { mapProperty } from './propertyMapper.js';

function escapeLike(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function createPropertyRepository(db) {
  return {
    async search(query) {
      const likeQuery = `%${escapeLike(query)}%`;
      const result = await db.query(
        `SELECT
           situs_address,
           situs_pid,
           totalsqftlivingarea,
           property_units,
           year_built,
           state_code,
           is_financialized,
           owner_name,
           agent_name,
           recent_purchase_date,
           owner_name_scraped,
           corp_business_name,
           group_assign,
           hhi_rank,
           rpl_themes
         FROM properties
         WHERE situs_address ILIKE $1 ESCAPE '\\'
            OR situs_pid ILIKE $1 ESCAPE '\\'
            OR owner_name ILIKE $1 ESCAPE '\\'
            OR owner_name_scraped ILIKE $1 ESCAPE '\\'
            OR corp_business_name ILIKE $1 ESCAPE '\\'
         ORDER BY
           CASE WHEN LOWER(situs_address) = LOWER($2) THEN 0 ELSE 1 END,
           situs_address
         LIMIT 1`,
        [likeQuery, query],
      );

      return result.rows[0] ? mapProperty(result.rows[0]) : null;
    },
  };
}
