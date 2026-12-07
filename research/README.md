# Collected data

Living costs and programmes gathered from official pages, with proof for every figure.

- `living-costs.json`, `programmes.json` and `scholarships.json`: the data. `proof` lists the official pages and the exact
  words on them that support the figures.
- `check.py`: downloads those pages and reports every statement that is no longer there. Run it before
  each new academic year. What it reports has changed and needs updating in the admin area.
- `build_sql.py`: turns living costs and programmes into a database migration.
- `build_scholarships.py`: the same for scholarships. Who may apply uses the groups in
  `nationalities.json`, such as `EEA` and `AFRICA`.

```bash
python research/check.py
python research/build_sql.py 2026-12-04 > supabase/migrations/<timestamp>_<name>.sql
python research/build_scholarships.py 2026-12-04 > supabase/migrations/<timestamp>_<name>.sql
```

Rules used when collecting:

- Only official pages count: universities, government portals and immigration authorities. Search
  results and other websites are never a source.
- What a page doesn't say stays empty. Nothing is estimated or filled in from memory.
- Sites that refuse automated visits are left alone.
- Conditions beyond a degree level and a minimum grade, such as required subjects, get their own entry
  requirement, so matching lists them as something to check.
- Yearly or academic-year amounts turned into monthly ones say so in their note.
