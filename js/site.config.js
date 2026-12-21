// Public page structure. Rename a page here; site.js applies the label and link to every
// `[data-page="<key>"]` element (header, footer, calls to action).
//
// To rename a page: change `label` below, and if `file` changes, rename the HTML file, update PAGES in
// scripts/build-public.mjs, and update the static fallback text/links in the HTML (what no-JS visitors see).
export const PAGES = {
  home: { file: 'index.html', label: 'Home' },
  capabilities: { file: 'capabilities.html', label: 'Capabilities' },
  team: { file: 'team.html', label: 'Team' },
  contact: { file: 'contact.html', label: 'Contact' }
};
