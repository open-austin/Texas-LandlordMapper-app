DELETE FROM properties
WHERE source_row_id IS NULL OR source_row_id = '';

ANALYZE properties;
