#!/usr/bin/env python3
"""Build a compact gzipped SQLite snapshot (FTS4 + group index) for Texas LandlordMapper."""

from __future__ import annotations

import argparse
import csv
import gzip
from pathlib import Path
import shutil
import sqlite3
import tempfile
import urllib.request

PUBLIC_CSV_URL = "https://storage.googleapis.com/landlord-mapper-public-data/owners_data_total_supp.csv"

COLUMNS = [
    "situs_year",
    "situs_address",
    "situs_pid",
    "situs_zip",
    "totalsqftlivingarea",
    "property_units",
    "year_built",
    "state_code",
    "is_owner_out_of_state",
    "is_financialized",
    "is_mom_and_pop",
    "owner_name",
    "agent_name",
    "recent_purchase_date",
    "county",
    "owner_name_scraped",
    "owner_active_year",
    "corp_business_name",
    "corp_ttn",
    "corp_sos_registration_status",
    "corp_tx_sos_file_num",
    "corp_registered_agent_name",
    "group_assign",
    "hhi_rank",
    "rpl_themes",
]

SAMPLE_ROWS = [
    {
        "situs_year": "2025",
        "situs_address": "1200 CYPRESS AVE",
        "situs_pid": "AUS-1001",
        "situs_zip": "78702",
        "totalsqftlivingarea": "4200",
        "property_units": "4",
        "year_built": "1972",
        "state_code": "B2",
        "is_owner_out_of_state": "FALSE",
        "is_financialized": "FALSE",
        "is_mom_and_pop": "TRUE",
        "owner_name": "CEDAR GROVE HOLDINGS",
        "agent_name": "N/A",
        "recent_purchase_date": "19358",
        "county": "Travis",
        "owner_name_scraped": "Cedar Grove Holdings",
        "owner_active_year": "2025",
        "corp_business_name": "Cedar Grove Holdings LLC",
        "corp_ttn": "32089112233",
        "corp_sos_registration_status": "Active",
        "corp_tx_sos_file_num": "0801122334",
        "corp_registered_agent_name": "Capitol Corporate Agents Inc.",
        "group_assign": "GROUP-100",
        "hhi_rank": "0.31",
        "rpl_themes": "0.48",
    },
    {
        "situs_year": "2025",
        "situs_address": "2200 OAKWOOD LN",
        "situs_pid": "AUS-1002",
        "situs_zip": "78704",
        "totalsqftlivingarea": "4800",
        "property_units": "6",
        "year_built": "1984",
        "state_code": "B2",
        "is_owner_out_of_state": "FALSE",
        "is_financialized": "FALSE",
        "is_mom_and_pop": "TRUE",
        "owner_name": "MARIGOLD RESIDENTIAL",
        "agent_name": "Maple Street Realty",
        "recent_purchase_date": "18276",
        "county": "Travis",
        "owner_name_scraped": "Marigold Residential",
        "owner_active_year": "2025",
        "corp_business_name": "Marigold Residential Properties LLC",
        "corp_ttn": "32089445566",
        "corp_sos_registration_status": "Active",
        "corp_tx_sos_file_num": "0804455667",
        "corp_registered_agent_name": "Registered Agent Services LLC",
        "group_assign": "GROUP-200",
        "hhi_rank": "0.42",
        "rpl_themes": "0.55",
    },
    {
        "situs_year": "2025",
        "situs_address": "2200 OAKWOOD TER",
        "situs_pid": "AUS-1008",
        "situs_zip": "78704",
        "totalsqftlivingarea": "6200",
        "property_units": "8",
        "year_built": "1991",
        "state_code": "B2",
        "is_owner_out_of_state": "FALSE",
        "is_financialized": "FALSE",
        "is_mom_and_pop": "TRUE",
        "owner_name": "OAKWOOD TERRACE HOLDINGS",
        "agent_name": "Maple Street Realty",
        "recent_purchase_date": "NA",
        "county": "Travis",
        "owner_name_scraped": "Oakwood Terrace Holdings",
        "owner_active_year": "2025",
        "corp_business_name": "Oakwood Terrace Holdings LLC",
        "corp_ttn": "32089445566",
        "corp_sos_registration_status": "Active",
        "corp_tx_sos_file_num": "0804455668",
        "corp_registered_agent_name": "Registered Agent Services LLC",
        "group_assign": "GROUP-200",
        "hhi_rank": "0.45",
        "rpl_themes": "0.50",
    },
    {
        "situs_year": "2025",
        "situs_address": "1705 S CONGRESS AVE",
        "situs_pid": "AUS-1004",
        "situs_zip": "78704",
        "totalsqftlivingarea": "9400",
        "property_units": "14",
        "year_built": "1978",
        "state_code": "B2",
        "is_owner_out_of_state": "TRUE",
        "is_financialized": "TRUE",
        "is_mom_and_pop": "FALSE",
        "owner_name": "CONGRESS STREET COMMUNITY VENTURES",
        "agent_name": "South Austin Property Partners",
        "recent_purchase_date": "NA",
        "county": "Travis",
        "owner_name_scraped": "Congress Street Community Ventures",
        "owner_active_year": "2025",
        "corp_business_name": "Congress Street Community Ventures LLC",
        "corp_ttn": "32089778899",
        "corp_sos_registration_status": "Active",
        "corp_tx_sos_file_num": "0807788990",
        "corp_registered_agent_name": "Texas Corporate Filings Inc.",
        "group_assign": "1",
        "hhi_rank": "0.61",
        "rpl_themes": "0.72",
    },
]


def iter_csv_rows(csv_path: Path):
    # owners_data_total_supp.csv includes WIN1252 bytes such as 0xc9 on line 86314.
    with csv_path.open("r", encoding="cp1252", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            yield [row.get(col, "") or "" for col in COLUMNS]


def iter_sample_rows():
    for row in SAMPLE_ROWS:
        yield [row.get(col, "") or "" for col in COLUMNS]


def build_snapshot(rows, output_path: Path) -> int:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmpdir:
        db_path = Path(tmpdir) / "snapshot.sqlite"
        conn = sqlite3.connect(db_path)
        try:
            col_defs = ", ".join(f'"{col}" TEXT' for col in COLUMNS)
            conn.execute(f"CREATE TABLE properties ({col_defs})")
            placeholders = ", ".join("?" for _ in COLUMNS)
            col_names = ", ".join(f'"{col}"' for col in COLUMNS)
            count = 0
            batch = []
            for row in rows:
                batch.append(row)
                count += 1
                if len(batch) >= 5000:
                    conn.executemany(f"INSERT INTO properties ({col_names}) VALUES ({placeholders})", batch)
                    batch.clear()
            if batch:
                conn.executemany(f"INSERT INTO properties ({col_names}) VALUES ({placeholders})", batch)

            conn.execute("CREATE INDEX idx_properties_group ON properties(group_assign)")
            conn.execute("CREATE INDEX idx_properties_pid ON properties(situs_pid)")
            conn.execute(
                """
                CREATE VIRTUAL TABLE properties_fts USING fts4(
                    content="properties",
                    situs_pid,
                    situs_address,
                    owner_name,
                    owner_name_scraped,
                    corp_business_name,
                    tokenize=unicode61
                )
                """
            )
            conn.execute("INSERT INTO properties_fts(properties_fts) VALUES ('rebuild')")
            conn.execute("ANALYZE")
            conn.commit()
        finally:
            conn.close()

        with db_path.open("rb") as src, gzip.open(output_path, "wb", compresslevel=6) as dst:
            while chunk := src.read(1024 * 1024):
                dst.write(chunk)
    return count


def build_from_url(url: str, output_path: Path) -> int:
    with tempfile.TemporaryDirectory() as tmpdir:
        csv_path = Path(tmpdir) / "owners_data_total_supp.csv"
        with urllib.request.urlopen(url) as response, csv_path.open("wb") as handle:
            shutil.copyfileobj(response, handle)
        return build_snapshot(iter_csv_rows(csv_path), output_path)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--input", type=Path, help="Path to owners_data_total_supp.csv")
    group.add_argument("--public", action="store_true", help="Download the public GCS CSV snapshot into a temporary folder and build from it")
    group.add_argument("--sample", action="store_true", help="Build a small validation sample snapshot")
    parser.add_argument("--url", default=PUBLIC_CSV_URL, help="Public CSV URL when using --public")
    parser.add_argument("--output", type=Path, required=True, help="Output .sqlite.gz path")
    args = parser.parse_args()

    if args.public:
        count = build_from_url(args.url, args.output)
    else:
        rows = iter_sample_rows() if args.sample else iter_csv_rows(args.input)
        count = build_snapshot(rows, args.output)
    print(f"Built {args.output} ({args.output.stat().st_size} bytes, {count} rows)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
