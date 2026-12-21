// Compila las pruebas con TypeScript y las corre con Node.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const salida = fs.mkdtempSync(path.join(os.tmpdir(), 'micartera-'));
const tsc = require.resolve('typescript/bin/tsc', { paths: [raiz] });
const pruebas = fs.readdirSync(__dirname).filter((a) => a.endsWith('.test.ts'));

try {
  execFileSync(process.execPath, [
    tsc, ...pruebas.map((p) => path.join(__dirname, p)),
    '--ignoreConfig', '--outDir', salida, '--rootDir', raiz,
    '--module', 'commonjs', '--target', 'es2022', '--types', 'node',
    '--strict', '--skipLibCheck', '--ignoreDeprecations', '6.0',
  ], { stdio: 'inherit', cwd: raiz });
  execFileSync(process.execPath, ['--test', ...pruebas.map((p) => path.join(salida, 'pruebas', p.replace('.ts', '.js')))], {
    stdio: 'inherit',
    // Las librerías se buscan en el proyecto aunque lo compilado quede en otra carpeta.
    env: { ...process.env, NODE_PATH: path.join(raiz, 'node_modules') },
  });
} catch {
  process.exitCode = 1;
} finally {
  fs.rmSync(salida, { recursive: true, force: true });
}
