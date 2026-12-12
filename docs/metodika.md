# Od študijného plánu po osobný kalendár

## Rozsah a podklady

Východiskom je [sekcia pre študentov FPV UCM](https://fpv.ucm.sk/sk/student/). Podklady boli skontrolované 12. decembra 2026 pre akademický rok 2026/27. Skratka APIN označuje aplikovanú informatiku. Počty sú záznamy v plánoch. Rovnaký názov sa môže vyskytnúť vo viacerých formách.

| Plán a pôvodný dokument | Forma | Počet záznamov | Mimo ponuky | Pred štátnicami | Celkový cieľ |
|---|---|---:|---:|---:|---:|
| [APIN-BcD19](https://fpv.ucm.sk/files/sk/studuj-fpv/bakalarske-studium/aplikovana-informatika/apin_bcd19.pdf) | bakalárska denná | 66 | 5 | 170 | 180 |
| [APIN-BcE23](https://fpv.ucm.sk/files/sk/studuj-fpv/bakalarske-studium/aplikovana-informatika/apin_bce23.pdf) | bakalárska externá | 66 | 9 | 170 | 180 |
| [APIN-MgD19](https://fpv.ucm.sk/files/sk/studuj-fpv/magisterske-inzinierske-studium/aplikovana-informatika/apin_mgd19.pdf) | magisterská denná | 40 | 9 | 106 | 120 |
| [APIN-MgE26](https://fpv.ucm.sk/files/sk/studuj-fpv/magisterske-inzinierske-studium/aplikovana-informatika/apin_mge26.pdf) | magisterská externá | 40 | 10 | 106 | 120 |

Znak **!** znamená, že predmet sa v danom roku nerealizuje. Pri **+** prichádza do úvahy až niektorý ďalší rok. Obe skupiny sa vylúčia z nového výberu, ale dajú sa označiť ako absolvované. Pri plánovaní ďalších ročníkov sa používa ponuka tohto vydania. Otvorenie predmetu v budúcom roku nemožno zaručiť.

Podklady k dátumom tvoria [harmonogram štúdia](https://fpv.ucm.sk/files/sk/studuj-fpv/dolezite-terminy/fpv_harmonogram_studia_2026_2027.pdf) a [harmonogram štátnych skúšok](https://fpv.ucm.sk/files/sk/student/harmonogram-statnych-skusok_fpv_2026_2027.pdf). Z druhého dokumentu sa použili riadky priamo pre aplikovanú informatiku. Preto sa v prvom letnom termíne rozlišuje 20. až 21. máj pre Mgr. a 1. až 2. jún 2027 pre Bc. Individuálne pridelenie dňa prever na fakulte. V kalendári nie je vypočítaný osobný termín odovzdania dokladov viazaný na konkrétny deň skúšky.

Ďalšie verejné zdroje sú [manuál pre prvákov](https://fpv.ucm.sk/files/sk/student/manual_pre_prvakov_fpv_ucm_2026_2027_final.pdf) a [legenda učební](https://fpv.ucm.sk/files/sk/oznamy/legenda_k_rozvrhom.pdf). Z nich sa nevytvára simulovaný oficiálny rozvrh.

## Spracovanie údajov

1. [Python](../tools/courses.py) overí štyri odtlačky PDF. Z každej tabuľky berie len polia predmetov. Vynechá osobné údaje vyučujúcich, zachová pôvodný kód, stranu a značku ponuky. Skrátené zlomy slov v tabuľkách sa normalizujú.
2. Nová prerekvizita, cudzia značka, nesúlad počtu riadkov alebo nesprávny počet základných kreditov zastaví spracovanie. Pri ďalšom akademickom roku treba samostatne skontrolovať legendu, sekcie, prahy, harmonogram a výnimky.
3. [Modul plánu](../web/plan.js) rozbalí dáta do máp podľa kódu. Jeden kód možno priradiť iba raz. Obdobie 7 predstavuje štátne skúšky pre oba stupne. Ostatné čísla sú poradové semestre od začiatku štúdia.

## Čo optimalizuje návrh

Najprv zachová používateľove umiestnenia a doplní povinné predmety a štátnice. Pevné voľby sa odpočítajú z minima povinne voliteľných predmetov. V bakalárskom pláne je vektor miním po semestroch **0, 0, 1, 2, 2, 1**, v magisterskom **1, 1, 2, 1**.

Dynamické programovanie ukladá pri každom vektore už vyplnených miest výber s najlepším súčtom bodov záujmu. Každý ďalší predmet je možné vynechať alebo zaradiť práve raz do jedného z prípustných semestrov. Prechádza sa snímka predchádzajúcich stavov. Dva odporúčané ročníky preto neznamenajú dvojnásobný kredit. Hlavným kritériom je počet vyplnených miest, druhým sú kľúčové slová v názve predmetu. Zhody rozhodne poradie v dokumente. Najviac 36 stavov v bakalárskom a 24 v magisterskom pláne stačí pri uvedených minimách.

Už označené kreditové zisky sa sčítajú oddelene. Kontroly používajú 10 po prvom semestri a 40 po prvom roku. Pri Bc. je ďalší bod po druhom roku s hranicou 80. Počet kreditov sám osebe nepotvrdzuje splnenie všetkých povinností. Silabus, voľné miesta, prípadné uznanie alebo individuálne výnimky treba riešiť s fakultou.

## Rozvrh a prenos

Dva bloky kolidujú pri rovnakom dni, spoločnom týždni a kladnej dĺžke prieniku. Časy ukončenia a začiatku sa môžu dotýkať. Párnosť používa ISO týždeň v kalendárnom roku. Ak má predmet iný rozpis, treba ho skontrolovať ručne.

[Kalendár](../web/calendar.js) zapisuje intervaly celodenných udalostí s vylúčeným koncovým dňom. Pre vyučovanie vytvorí jednotlivé výskyty v časovom pásme Europe/Bratislava a prepočíta každý začiatok aj koniec do UTC. Pri zmene času sa tak lokálna hodina neposunie. Export vynechá interval veľkonočných prázdnin. Ďalšie sviatky, rektorské voľno, bloková výučba a náhradné hodiny si vyžadujú individuálnu korekciu.

Každý súbor je jednorazová snímka. Zmena zdroja sa do importovaného kalendára automaticky neprenesie. Pred ďalším importom porovnaj obsah, aby nevznikli duplicitné udalosti.
