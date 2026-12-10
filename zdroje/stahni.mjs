// Stáhne dokumenty ze zdroje/seznam.tsv do zdroje/soubory/<tema>/ a zapíše zdroje/stav.tsv.
// Spuštění z kořene repa: node zdroje/stahni.mjs   (self-check: node zdroje/stahni.mjs --test)
// Už stažené a platné soubory přeskočí, takže jde pouštět opakovaně.
import { readFile, writeFile, mkdir, rename, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, extname } from 'node:path';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const pexec = promisify(execFile);

const KOREN = 'zdroje';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const pauza = (ms) => new Promise((r) => setTimeout(r, ms));

// Servery často místo souboru vrátí HTML s chybou nebo captchou – proto kontrola obsahu, ne jen kódu 200.
export function vypadaJakoSoubor(nazev, buf) {
  const ext = extname(nazev).toLowerCase();
  const zacatek = buf.subarray(0, 16).toString('latin1');
  if (ext === '.pdf') return zacatek.startsWith('%PDF');
  if (ext === '.zip' || ext === '.xlsx') return zacatek.startsWith('PK');
  if (ext === '.json') return /^\s*[[{]/.test(buf.subarray(0, 64).toString('utf8'));
  if (ext === '.html') return buf.length > 5000 && /<html/i.test(buf.subarray(0, 4000).toString('utf8'));
  return buf.length > 0;
}

// curl, ne fetch: fetch v Node 24 na některých serverech padá chybou, kterou nejde chytit (undici assert).
const TMP = join(KOREN, 'soubory', '.stahovani.tmp');
async function stahni(url, pokusu = 3) {
  let posledni;
  await mkdir(dirname(TMP), { recursive: true });
  for (let i = 0; i < pokusu; i++) {
    try {
      // EUR-Lex skripty blokuje; úřední úložiště Publications Office vydá PDF podle hlaviček (česky)
      const hlavicky = url.includes('publications.europa.eu/resource/') ? ['-H', 'Accept: application/pdf', '-H', 'Accept-Language: ces'] : [];
      const { stdout } = await pexec('curl', ['-sSL', '-A', UA, ...hlavicky, '--max-time', '300', '-o', TMP, '-w', '%{http_code}', url]);
      const kod = Number(stdout.trim());
      if (kod >= 200 && kod < 300) return await readFile(TMP);
      posledni = `HTTP ${kod}`;
      if (kod !== 429 && kod < 500) break; // 403/404 se opakováním nespraví
    } catch (e) {
      posledni = e.stderr?.trim() || e.message;
    }
    await pauza([10_000, 30_000, 60_000][i] ?? 60_000);
  }
  throw new Error(posledni);
}

// doi:… → PDF z Europe PMC (EFSA posudky jsou na Wiley zablokované pro skripty, v Europe PMC část z nich je).
async function adresaZDoi(doi) {
  const q = encodeURIComponent(`DOI:"${doi}"`);
  const buf = await stahni(`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${q}&format=json&resultType=lite`);
  const vysledky = JSON.parse(buf.toString('utf8')).resultList.result;
  const pmcid = vysledky.find((x) => x.pmcid)?.pmcid;
  if (!pmcid) throw new Error(`není v Europe PMC – stáhnout ručně z https://doi.org/${doi}`);
  return `https://europepmc.org/articles/${pmcid}?pdf=render`;
}

async function hlavni() {
  const radky = (await readFile(join(KOREN, 'seznam.tsv'), 'utf8')).trim().split(/\r?\n/).slice(1).map((r) => r.split('\t'));
  // doi: až nakonec – Europe PMC po sérii dotazů dočasně blokuje (403), ať mezitím vychladne
  radky.sort((a, b) => a[2].startsWith('doi:') - b[2].startsWith('doi:'));
  const stav = [['tema', 'soubor', 'stav', 'bajtu', 'sha256', 'poznamka']];
  for (const [tema, soubor, zdroj] of radky) {
    const cil = join(KOREN, 'soubory', tema, soubor);
    let buf = null;
    try {
      buf = await readFile(cil);
      if (!vypadaJakoSoubor(soubor, buf)) buf = null;
    } catch {}
    let poznamka = 'už staženo';
    if (!buf) {
      try {
        const url = zdroj.startsWith('doi:') ? await adresaZDoi(zdroj.slice(4)) : zdroj;
        buf = await stahni(url);
        if (!vypadaJakoSoubor(soubor, buf)) throw new Error(`server nevrátil ${extname(soubor)} (asi chybová stránka)`);
        await mkdir(dirname(cil), { recursive: true });
        await writeFile(cil + '.part', buf);
        await rename(cil + '.part', cil);
        poznamka = url;
      } catch (e) {
        stav.push([tema, soubor, 'CHYBA', '', '', e.message]);
        console.log(`CHYBA  ${soubor}: ${e.message}`);
        await pauza(2000);
        continue;
      }
      await pauza(2000);
    }
    stav.push([tema, soubor, 'ok', String(buf.length), createHash('sha256').update(buf).digest('hex'), poznamka]);
    console.log(`ok     ${soubor} (${(buf.length / 1024 / 1024).toFixed(1)} MB)`);
  }
  await writeFile(join(KOREN, 'stav.tsv'), stav.map((r) => r.join('\t')).join('\n') + '\n');
  const chyb = stav.filter((r) => r[2] === 'CHYBA').length;
  console.log(`\nHotovo: ${stav.length - 1 - chyb} ok, ${chyb} chyb. Přehled v zdroje/stav.tsv`);
}

if (process.argv.includes('--test')) {
  assert.equal(vypadaJakoSoubor('a.pdf', Buffer.from('%PDF-1.7 ...')), true);
  assert.equal(vypadaJakoSoubor('a.pdf', Buffer.from('<html>403</html>')), false);
  assert.equal(vypadaJakoSoubor('a.zip', Buffer.from('PK\x03\x04')), true);
  assert.equal(vypadaJakoSoubor('a.json', Buffer.from('  {"a":1}')), true);
  assert.equal(vypadaJakoSoubor('a.json', Buffer.from('<!doctype html>')), false);
  assert.equal(vypadaJakoSoubor('a.html', Buffer.from('<html>' + 'x'.repeat(6000))), true);
  assert.equal(vypadaJakoSoubor('a.html', Buffer.from('<html>chyba</html>')), false);
  console.log('self-check ok');
} else {
  await hlavni();
}
