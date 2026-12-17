import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';

const outFile = path.resolve(process.cwd(), 'api/index.ts');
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
    js: '// @ts-nocheck\n// Auto-generated self-contained Serverless entrypoint for Vercel (/api/*)\n',
  },
});

const legacyJs = path.resolve(process.cwd(), 'api/index.js');
if (fs.existsSync(legacyJs)) {
  fs.unlinkSync(legacyJs);
}

console.log('Built Vercel serverless API bundle:', outFile);
