# Official registers

Universities loaded in bulk from the registers in which each country lists the institutions it
recognises. One module per country reads its register, and `build.py` writes two files:

- `data/<country>.json`: what was read, with the register, its licence and the date. Review
  this file before loading.
- `supabase/data/registers/<country>.sql`: run it in the Supabase SQL Editor, after the
  migration `20261210090000_register_imports.sql`. It shows how many institutions were added,
  refreshed, kept and archived.

```bash
pip install openpyxl          # once, for registers published as Excel files
python research/registers/build.py us 2026-12-08
```

Downloads are kept in `.cache/` (not committed). Delete a file there to download it again.

## Rules

- Only official registers: government departments, regulators and accreditation bodies.
  Rankings, directories and other websites are never a source.
- Records are published at once. Each one links to its register entry (or the register) as its
  source, and the date the register was read is the date it was checked. After the usual
  period, the site shows "Verification due" until the file is built and run again.
- What a register does not state stays empty. A type the register does not give is shown as
  "Type not on record", never guessed.
- Records collected by hand, and records an editor is working on, are never changed by an
  import.
- An institution the register no longer lists is archived (hidden), not deleted.

## Registers

| Country                        | Register                                                         | Included                                                            | Licence                 |
| ------------------------------ | ---------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------- |
| United States (`us`)           | College Scorecard, U.S. Department of Education                  | Operating institutions that award a bachelor's degree or higher     | Public domain           |
| Australia (`au`)               | CRICOS, Department of Education                                  | Providers with a current course at bachelor's level or higher       | CC BY 2.5 AU            |
| United Kingdom, England (`uk`) | The OfS Register, Office for Students                            | Providers with degree awarding powers or the university title       | Open Government Licence |
| France (`fr`)                  | Paysage, Ministère de l'Enseignement supérieur                   | The ministry's list of main higher education institutions           | Licence Ouverte 2.0     |
| Netherlands (`nl`)             | Open onderwijsdata, DUO                                          | Government funded universities and universities of applied sciences | CC BY 4.0               |
| Norway (`no`)                  | DBH, HK-dir                                                      | Current universities and university colleges, state and private     | NLOD 2.0                |
| Poland (`pl`)                  | POL-on (RAD-on), Ministry of Science                             | Operating public, non-public and church universities                | Open data, free reuse   |
| Spain (`es`)                   | RUCT, Ministry of Science and Universities                       | Every university in the register, public and private                | Public register         |
| Finland (`fi`)                 | Opintopolku, Opetushallitus                                      | Universities and universities of applied sciences                   | CC BY 4.0               |
| New Zealand (`nz`)             | Directory of Tertiary Education Providers, Ministry of Education | Universities, wānanga and institutes of technology                  | CC BY 4.0               |
| South Korea (`kr`)             | National standard data on universities, KCUE (data.go.kr)        | Universities (main campus), with English names                      | KOGL Type 1             |
| Japan (`jp`)                   | Study in Japan school search, JASSO                              | Schools with a degree programme open to international students      | JASSO website policy    |

A register entry that is the same institution as a record collected by hand, under another name
and web address, goes in its module's `SAME_AS` (entry: the hand record's web address). The import
then recognises the hand record and leaves it alone.

Countries not listed yet still show only the universities collected by hand.
