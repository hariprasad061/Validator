Supabase / Postgres setup for XML Validator Portal

Files:
- `schema.sql` — DB schema (tables, indexes, extensions)
- `seed.sql` — sample seed data (rails, message types, admin placeholder, example schema and rules)

How to apply (Supabase console):
1. Create a new project in Supabase (https://app.supabase.com).
2. Open the SQL Editor and paste the contents of `schema.sql` and run it.
3. Paste `seed.sql` into the SQL editor and run it to add sample data.

How to apply (psql / local Postgres):
1. Ensure Postgres is running and you have connection details.
2. Run:

```bash
psql -h <host> -U <user> -d <db> -f server/db/schema.sql
psql -h <host> -U <user> -d <db> -f server/db/seed.sql
```

Notes:
- For production, prefer Supabase Auth for user management rather than inserting users into the `users` table.
- `schemas.xsd_text` and `rules.rules_json` store parsed content for fast lookup. Raw uploaded files should be stored in Supabase Storage and referenced via `file_path`.
- After importing, use the Supabase dashboard to inspect tables, enable Row-Level Security (RLS), and create policies that allow only admins to insert/update/delete `schemas` and `rules`.

Next steps I can implement:
- Add server-side endpoints to fetch active schema and rules for a selected rail/message type.
- Integrate Supabase Auth and implement RBAC middleware in `server/index.js`.
- Add admin UI pages in `client/` to manage schemas and rules (upload XSD/workbook, set active version).
