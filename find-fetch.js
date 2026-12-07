const fs = require('fs');
const s = fs.readFileSync(process.argv[2], 'utf8');
const pats = [
  /Fetch \$\{[^}]{1,24}\}/g,
  /`Fetch[^`]{0,50}`/g,
  /"Fetch[^"]{0,50}"/g,
  /Push \$\{[^}]{1,24}\}/g,
  /Pull \$\{[^}]{1,24}\}/g,
  /force_push|Force push/g,
];
for (const re of pats) {
  const m = s.match(re) || [];
  console.log(re.source, '=>', JSON.stringify([...new Set(m)].slice(0, 10)));
}
