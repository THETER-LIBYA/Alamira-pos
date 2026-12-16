import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';

const outFile = path.resolve(process.cwd(), 'api/index.mjs');
fs.mkdirSync(path.dirname(outFile), { recursive: true });

await build({
  entryPoints: [path.resolve(process.cwd(), 'src/server/vercelEntry.ts')],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  packages: 'external',
  outfile: outFile,
  banner: {
    js: '// Auto-generated single-file ESM Serverless bundle for Vercel (/api/*)\n',
  },
});

console.log('Built Vercel serverless API bundle:', outFile);
