// Public page structure. Rename a page here; site.js applies the label and link to every
// `[data-page="<key>"]` element (header, footer, calls to action).
//
// "Applications" is a working title. To rename it:
//   1. change `label` below (and optionally `title` / `file`),
//   2. if `file` changes, rename the HTML file and update PAGES.applications.file in scripts/build-public.mjs,
//   3. update the static fallback text/links in the HTML (they are what search engines and no-JS visitors see).
export const PAGES = {
  home: { file: 'index.html', label: 'Home' },
  applications: { file: 'applications.html', label: 'Applications' },
  team: { file: 'team.html', label: 'Team' },
  contact: { file: 'contact.html', label: 'Contact' }
};
