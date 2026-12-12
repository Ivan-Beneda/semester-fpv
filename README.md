# Semester FPV

[Otvoriť plánovač](https://ivan-beneda.vezen.chatgpt.site/play/semester-fpv/?lang=sk) · [English demo](https://ivan-beneda.vezen.chatgpt.site/play/semester-fpv/?lang=en) · [Technická dokumentácia](docs/metodika.md) · [API](docs/api.md)

Študent aplikovanej informatiky si môže porovnať štyri študijné plány FPV UCM, zostaviť výber predmetov, overiť kolízie rozvrhu a preniesť termíny do kalendára. Nezávislá portfóliová aplikácia pre akademický rok **2026/27**. UCM ani fakulta ju neprevádzkujú. Záväzný zápis, dostupnosť predmetov a vlastné termíny si over v AIS2 a na fakulte.

## Vyskúšaj za minútu

1. Vyber **Bc. · denné · APIN-BcD19** a otvor **Navrhnúť plán**.
2. Vyber **Hry a grafika**. V prázdnom pláne návrh pridelí 170 kreditov pred štátnicami a spolu 180. Kým neoznačíš absolvovanie, získané kredity zostanú na nule.
3. Po potvrdení otvor **3. ročník → Letný semester → Tvorba počítačových hier**. Detail obsahuje odkaz na konkrétnu stranu plánu.
4. V karte **Týždeň** pridaj predmetu čas. Pri druhej hodine skús rovnaký čas, potom zvoľ pre jednu hodinu párne a pre druhú nepárne týždne. Konflikt zmizne.
5. V časti **Termíny** zmeň obdobie na prvý termín štátnic. Stiahni si samostatný kalendár udalostí fakulty.

![Rozpracovaný plán tretieho ročníka](docs/preview.webp)

[Detail návrhu](docs/proposal.webp) · [Rozvrh v mobile](docs/phone.webp) · [Akademický rok](docs/terminy.webp)

## Z rozvrhu na mapu

V časti **Týždeň** pridaj k hodine učebňu `SMS35`. Po uložení otvor odkaz pri hodine. [Kompas UCM](https://ivan-beneda.vezen.chatgpt.site/play/kompas-ucm/?lang=sk#room=SMS35) v novej karte ukáže budovu, cestu a odkaz na pôvodný zdroj. Vyskúšaj aj `SMŠ21` v Špačinciach.

Odkaz vznikne iba pri presnej zhode s jedným z 21 doložených kódov v [katalógu](https://github.com/Ivan-Beneda/kompas-ucm/blob/main/web/places.json). Text ako `SMS35 – skupina B` ostane obyčajným textom. Aplikácia vkladá do fragmentu odkazu iba známy kód, bez dátumu, mena predmetu a rozvrhu. Mapa je nezávislá študentská ukážka. Aktuálnu miestnosť si over v AIS2.

## Spustenie

Stačí Node.js 24 alebo novší. Verejná časť používa natívne moduly, načítava lokálne písma a na beh nepotrebuje balíky z npm.

```sh
node server.mjs
```

Otvoriť [localhost na porte 4202](http://127.0.0.1:4202/). Port sa dá zmeniť premennou prostredia `PORT`. Aplikáciu spúšťaj cez HTTP na loopback adrese alebo cez HTTPS.

### Testovanie

```sh
node --test tests/*.test.mjs
npm ci
npx playwright install chromium
npm run test:browser
```

S nainštalovaným Edge stačí v PowerShelli pred posledným krokom nastaviť `$env:CHANNEL='msedge'`. Kontrolu zverejnenej ukážky zapne premenná `QA_BASE` s adresou koreňa portfólia. [Testy výpočtov](tests/planning.test.mjs) pokrývajú aj neplatné vstupy a prekrytia rozvrhu, časové pásmo a export. [Testy prehliadača](tests/browser.mjs) prechádzajú päť používateľských scenárov vrátane prepínania programov, lokálnej práce pri výpadku verejného API, mobilného zobrazenia a súbežných zmien rozvrhu v dvoch kartách.

### Overenie podkladov

```sh
python -m pip install -r requirements.txt
python tools/courses.py --check
```

Skript kontroluje SHA-256 zdrojov pred čítaním tabuliek a porovná bajty nového výstupu s `web/plans.json`. Po zmene PDF sa zastaví. Bez `--check` obnoví lokálny výstup z overených súborov. Zdrojové PDF sa do repozitára nepridávajú.

## Rozsah a súkromie

Výber predmetov, získané kredity, čas aj učebňa zostávajú v profile prehliadača. Každý plán má vlastné úložisko. Ak ho upravíš v druhej karte, výber sa obnoví aj v prvej a rozpísané polia zostanú vyplnené. Ak sa medzitým zmenila tá istá hodina, svoj návrh môžeš uložiť ako samostatnú hodinu. Ďalší človek používajúci rovnaký profil ho môže vidieť. Na zdieľanom počítači používaj súkromné okno. Nezadávaj mená ani prihlasovacie údaje. Server ponúka všeobecné návrhy a verejné termíny. Nespája sa s účtom AIS2, neprihlasuje na predmety a nevydáva potvrdenie o splnení podmienok.

Od 13. 12. 2026 aplikácia pred zápisom porovnáva poslednú načítanú verziu s aktuálnym obsahom úložiska. V prehliadačoch s Web Locks vykoná porovnanie a zápis pod zámkom príslušného plánu. Pri súbežnom zápise môžu karty krátko vidieť rôzne verzie údajov. Aplikácia v prehliadačoch s [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request) po zápise podrží zámok ešte 100 ms. Počas toho sa už nové údaje zobrazujú. Ďalšia karta pred zápisom znova porovná obsah. Ide o obmedzenie rizika, [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html) nezaručuje transakcie medzi kartami. Bez podpory zámkov zostáva len kontrola pred zápisom.

Projekt vznikol s pomocou AI. Pôvod a hranice spracovaných údajov opisuje [metodika](docs/metodika.md). Písma Manrope a Source Serif Pro sú súčasťou balíka s licenciami [OFL Manrope](web/manrope-OFL.txt) a [OFL Source Serif Pro](web/Source-Serif-Pro-OFL.txt).
