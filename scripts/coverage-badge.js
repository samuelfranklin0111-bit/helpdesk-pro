// Gera docs/coverage-badge.svg a partir do relatório REAL de cobertura (coverage/coverage-summary.json).
// Uso: npm run test:coverage && npm run coverage:badge
import fs from 'node:fs';

const resumoPath = 'coverage/coverage-summary.json';
if (!fs.existsSync(resumoPath)) {
  console.error('Relatório não encontrado. Rode antes: npm run test:coverage');
  process.exit(1);
}
const pct = JSON.parse(fs.readFileSync(resumoPath, 'utf8')).total.lines.pct;
const cor = pct >= 80 ? '#2da44e' : pct >= 70 ? '#dfb317' : '#cf222e';
const texto = `${pct.toFixed(1)}%`;
const larguraEsq = 70;
const larguraDir = 58;
const total = larguraEsq + larguraDir;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="20" role="img" aria-label="cobertura: ${texto}">
  <title>cobertura: ${texto}</title>
  <rect width="${larguraEsq}" height="20" fill="#555"/>
  <rect x="${larguraEsq}" width="${larguraDir}" height="20" fill="${cor}"/>
  <g fill="#fff" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle">
    <text x="${larguraEsq / 2}" y="14">cobertura</text>
    <text x="${larguraEsq + larguraDir / 2}" y="14">${texto}</text>
  </g>
</svg>
`;
fs.writeFileSync('docs/coverage-badge.svg', svg);
console.log(`Badge gerado: docs/coverage-badge.svg (${texto} das linhas dos serviços de negócio)`);
