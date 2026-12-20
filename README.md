# TriBridge ecosystem

The shared directory for every TriBridge project: one project list, one hub page, one account.

- To add a project: open **Issues > New issue > Add a project to the TriBridge ecosystem** and fill it in. The hub, the portfolio and the "More from TriBridge" panels update by themselves.
- To change a project: edit its file in `apps/`.
- Your connect snippets, with real addresses filled in, are on the **connect** page of the site.
- The TriBridge ID address and publishable key are the repository secrets `TRIBRIDGE_SUPABASE_URL` and `TRIBRIDGE_SUPABASE_KEY` (Settings > Secrets and variables > Actions). Other settings are in `config/site.json`.

Everything in `docs/` is rebuilt by the Ecosystem workflow. Do not edit the generated files there (`index.html`, `apps.json`, `milestones.json`, `config.js`, `icons`, `connect`). `config.js` and `connect` hold your Supabase address, so the workflow publishes them to the site but never saves them in this repo.
