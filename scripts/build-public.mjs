// Builds the public site into ./dist from an explicit allowlist, then audits the result.
// Nothing is deployed unless it is listed here or referenced by a published page, so internal files
// (render sources, CAD, notes, playground, old pages) can never leak through "publish = ." again.
//
//   node scripts/build-public.mjs          build + audit
//   node scripts/build-public.mjs --audit  audit an existing dist/ only

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

// Public pages. Keep in sync with PAGES in js/site.config.js. Development and Market are archived, not published.
const PAGES = ['index.html', 'capabilities.html', 'team.html', 'contact.html'];
const FILES = ['site.css', 'homepage.css', 'pages.css', 'team.css', 'capabilities.css', 'homepage.js', 'theme-config.js', 'favicon.ico', 'CNAME'];
const DIRS = ['js', 'vendor', 'assets/dd', 'assets/fonts'];

// Anything matching these must never appear in the published output.
const FORBIDDEN_PATH = /(_private_cad|DinaDynamics_Renders|assets\/Capabilities|internal_review|_internal|masters_exr|\/blender\/|\/frames\/|\/previews\/|\/stills_4k\/|\/transparent\/|\/scripts\/|design-playground|WEBSITE_RENDER_HANDOFF|nodraco|-old\.|\.github|playwright|\/archive\/)/i;
const FORBIDDEN_EXT = /\.(blend1?|exr|step|stp|iges|igs|f3d|f3z|sldprt|sldasm|fbx|obj|stl|py|bat|sh|md|zip|log|map|psd|ai)$/i;
const FORBIDDEN_NAME = /(^|\/)(\.DS_Store|__MACOSX|\.env.*|.*\.pem|.*\.key)$/i;
const MAX_BYTES = 12 * 1024 * 1024;

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const rel = file => relative(dist, file).split(sep).join('/');

function audit() {
    const problems = [];
    const files = walk(dist);
    files.forEach(file => {
        const path = '/' + rel(file);
        const size = statSync(file).size;
        if (FORBIDDEN_PATH.test(path) || FORBIDDEN_EXT.test(path) || FORBIDDEN_NAME.test(path)) problems.push(`forbidden file: ${path}`);
        if (size > MAX_BYTES) problems.push(`oversized file (${(size / 1048576).toFixed(1)} MB): ${path}`);
    });
    const total = files.reduce((sum, f) => sum + statSync(f).size, 0);
    if (problems.length) {
        console.error('\nPublic build audit FAILED:\n' + problems.map(p => '  ✗ ' + p).join('\n'));
        process.exit(1);
    }
    console.log(`Audit passed: ${files.length} files, ${(total / 1048576).toFixed(1)} MB, no internal or oversized files.`);
}

if (process.argv.includes('--audit')) {
    if (!existsSync(dist)) { console.error('dist/ does not exist. Run the build first.'); process.exit(1); }
    audit();
    process.exit(0);
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const copy = path => {
    const from = join(root, path);
    if (!existsSync(from)) throw new Error(`Missing allowlisted path: ${path}`);
    // pages load the graded copy of a render (scripts/grade-renders.py), so its original is not published
    const superseded = src => {
        const inDD = relative(join(root, 'assets/dd'), src);
        return !inDD.startsWith('..') && statSync(src).isFile() && existsSync(join(root, 'assets/dd/graded', inDD));
    };
    cpSync(from, join(dist, path), { recursive: true, filter: src => !/\.DS_Store$/.test(src) && !superseded(src) });
};
[...PAGES, ...FILES, ...DIRS].forEach(copy);

// Legacy pages reference a few files in assets/. Publish only those that are actually referenced.
const referenced = new Set();
walk(dist).filter(f => /\.(html|css|js)$/.test(f) && !/\/vendor\//.test(f.split(sep).join('/'))).forEach(file => {
    for (const match of readFileSync(file, 'utf8').matchAll(/assets\/[^"'()<>\s?#]+(?:\s[^"'()<>?#]+)?\.(?:png|jpe?g|svg|webp|gif|mp4|webm|pdf|woff2?)/gi)) referenced.add(decodeURIComponent(match[0]));
});
referenced.forEach(path => { if (!existsSync(join(dist, path)) && existsSync(join(root, path)) && statSync(join(root, path)).isFile()) copy(path); });

// Branch deploys and previews must never be indexed. Netlify sets CONTEXT; production is the only indexable one.
if (process.env.CONTEXT && process.env.CONTEXT !== 'production') {
    writeFileSync(join(dist, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n');
    console.log(`Non-production context "${process.env.CONTEXT}": added X-Robots-Tag noindex.`);
}

audit();
