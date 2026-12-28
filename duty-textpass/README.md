# Duty Textpass

The public template app links to an owner-only deployment. ER and Ward each save one current draft. Wait for Saved before switching devices. Reopen the page to retrieve changes. This is not a historical record.

## Build and test

Run `python3 build.py` and then `node test.mjs` from this folder using Node 24. The tests use an in-memory database and synthetic data.

## Hosting

The worker requires a D1 binding named DB and the schema in drizzle. The hosting layer must enforce owner-only access to every route, including /draft/*, before requests reach the worker. There is no user separation inside the worker. Never deploy it publicly. Keep hosting IDs, secrets and clinical records out of this repository. GitHub changes do not automatically redeploy the private service.
