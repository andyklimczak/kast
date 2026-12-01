import { readFile, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';

async function licenseBanner(packages) {
  const licenses = await Promise.all(packages.map(async (pkg) => {
    const text = await readFile(`node_modules/${pkg}/LICENSE`, 'utf8');
    return `${pkg}\n${text.trim()}`;
  }));
  return `/*!\n${licenses.join('\n\n').replaceAll('*/', '* /')}\n*/`;
}

const outdir = '../internal/api/handler/playerdist';
await rm(outdir, { recursive: true, force: true });
await build({
  entryPoints: ['player.jsx'],
  outdir,
  bundle: true,
  minify: true,
  target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: {
    js: await licenseBanner(['react', 'react-dom', 'scheduler', 'hls.js']),
    css: await licenseBanner(['tailwindcss', '@fontsource/ibm-plex-sans', '@fontsource/ibm-plex-mono', '@fontsource/instrument-serif']),
  },
  loader: { '.woff': 'file', '.woff2': 'file' },
  plugins: [{
    name: 'tailwind',
    setup(build) {
      build.onLoad({ filter: /[/\\]player\.css$/ }, async ({ path }) => {
        const result = await postcss([tailwindcss({
          content: ['./player.jsx', '../internal/api/handler/player.html'],
          theme: {
            extend: {
              fontFamily: {
                sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
                mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
                serif: ['"Instrument Serif"', 'serif'],
              },
              borderRadius: { none: '0', DEFAULT: '0', sm: '0', md: '0', lg: '0', xl: '0', '2xl': '0', '3xl': '0' },
            },
          },
        })]).process(await readFile(path, 'utf8'), { from: path });
        return { contents: result.css, loader: 'css', resolveDir: dirname(path) };
      });
    },
  }],
});
