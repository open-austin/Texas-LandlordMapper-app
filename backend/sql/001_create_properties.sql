CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS properties (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  source_row_id text,
  situs_year text,
  situs_address text,
  situs_pid text,
  situs_zip text,
  totalsqftlivingarea text,
  property_units text,
  year_built text,
  state_code text,
  is_owner_out_of_state text,
  is_owner_occupied text,
  is_financialized text,
  is_mom_and_pop text,
  legallocationdesc text,
  owner_name text,
  owner_address text,
  owner_zip text,
  agent_name text,
  agent_address text,
  recent_purchase_date text,
  totalpropmktvalue text,
  county text,
  owner_name_scraped text,
  owner_scraped_title text,
  owner_address_scraped text,
  owner_active_year text,
  corp_business_name text,
  corp_ttn text,
  corp_mail_address text,
  corp_right_to_transact_business_tx_status text,
  corp_state_of_formation text,
  corp_sos_registration_status text,
  corp_effective_sos_registration_date text,
  corp_tx_sos_file_num text,
  corp_registered_agent_name text,
  corp_registered_agent_mail_add text,
  situs_lat text,
  situs_long text,
  match_indicator text,
  match_type text,
  tiger_line_id text,
  tiger_side text,
  state_fips text,
  county_fips text,
  census_tract text,
  census_block text,
  group_assign text,
  hhi_score text,
  hhi_rank text,
  total_population text,
  below_150_pov_perc text,
  uninsured_perc text,
  below_150_pov_perc_duplicate text,
  no_hs_dip_perc text,
  disability_perc text,
  single_parent_perc text,
  unemp_rate_perc text,
  minority_perc text,
  crowded_housing_perc text,
  no_vehicle_perc text,
  limited_eng_perc text,
  group_quarter_perc text,
  rpl_theme1 text,
  rpl_theme2 text,
  rpl_theme3 text,
  rpl_theme4 text,
  spl_themes text,
  rpl_themes text
);

CREATE INDEX IF NOT EXISTS properties_situs_address_trgm_idx
  ON properties USING gin (situs_address gin_trgm_ops);
CREATE INDEX IF NOT EXISTS properties_owner_name_trgm_idx
  ON properties USING gin (owner_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS properties_owner_name_scraped_trgm_idx
  ON properties USING gin (owner_name_scraped gin_trgm_ops);
CREATE INDEX IF NOT EXISTS properties_corp_business_name_trgm_idx
  ON properties USING gin (corp_business_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS properties_situs_pid_idx ON properties (situs_pid);
CREATE INDEX IF NOT EXISTS properties_situs_pid_trgm_idx
  ON properties USING gin (situs_pid gin_trgm_ops);
CREATE INDEX IF NOT EXISTS properties_group_assign_idx ON properties (group_assign);
