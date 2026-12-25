// ================== RIVALRY INTROS ==================
// What the fighters say to each other on the VS screen. Two lines: one opens, the other answers.
// The lines are in Serbian and are read out by a Serbian, Croatian or Bosnian voice if the computer has one.
// Names are the fighters' names in lowercase. Keep a line under 75 letters, so it fits its bubble and can be said in 2 s.
//
// RIVALRIES: special talks for two fighters. Whoever is named first speaks first, whichever side they are on.
//            Add more talks to a pair and one is picked at random.
// TAUNTS   : for every other pair, one of `opens` from one fighter and one of `answers` from the other.
//            An answer has to make sense after any opening line.
//
// To play recordings instead of the computer voice, list them in voices.js as
//   vladimir_vs_zebi_1a, vladimir_vs_zebi_1b   (first talk of that pair, first and second line)

export const RIVALRIES = {
  'vladimir vs zebi': [
    ['Gde ti je timesheet?', 'Nemam kad. Sedim. U Herman Miller stolici.'],
    ['Ta stolica košta više od svih mojih kazni.', 'I vredi svaki dinar.'],
  ],
  'vladimir vs dragan': [
    ['Osam sati piva nije projekat.', 'Jeste, samo je dugoročan.'],
  ],
  'vladimir vs mare': [
    ['Ja pljujem otrov.', 'Ja duvam lepak. Nismo isti nivo.'],
    ['Slepile su ti se strane u timesheetu.', 'Meni su sve strane slepljene.'],
  ],
  'vladimir vs luka': [
    ['Je l\' ti AI popunjava timesheet?', 'Da. I naplaćuje ti 200.000 tokena.'],
  ],
  'zebi vs djox': [
    ['Pazi stolicu, original je.', 'Super, baš mi treba nešto za bench.'],
  ],
  'zebi vs kumara': [
    ['Ja se pretvaram u konja.', 'Slatko. Ja jašem slona.'],
  ],
  'slavko vs kare': [
    ['Pravi fudbal se igra na stolu.', 'Pravi fudbal nema ručke.'],
    ['Moji igrači nikad ne napuštaju teren.', 'Zato što su nabijeni na šipku.'],
  ],
  'gari vs kare': [
    ['Proooobaj!', 'Makazice su jače od slobodnjaka. Pitaj bilo koga.'],
  ],
  'gari vs zoki': [
    ['Ovo dajem i sa penala.', 'Ne bih ja. Ja bih iz kornera!'],
  ],
  'slavko vs gari': [
    ['Za stolom nema vrtenja!', 'Na stadionu nema stolova!'],
  ],
  'luka vs saki': [
    ['Moj AI zna celu istoriju.', 'Pola izmišlja. Kod mene je knjiga.'],
    ['Pitaj me bilo šta.', 'Važi. Šta zaboraviš kad ti pukne kontekst?'],
  ],
  'saki vs kosmajac': [
    ['Hoćeš da čuješ vic?', 'Čitam ti misli. Nije smešan.'],
  ],
  'dragan vs mare': [
    ['Probaj pivo. Ima ga u buretu.', 'Probaj lepak. Drži te ceo dan.'],
  ],
  'dragan vs djox': [
    ['Ja dižem burad.', 'Ti ih prazniš. Ja dižem.'],
  ],
  'ludaja vs kumara': [
    ['Je l\' ti tigar jede bundevu?', 'Jede onog ko je baci.'],
  ],
  'ludaja vs dragan': [
    ['Jesmo za pivo od bundeve?', 'E, sad si na mojoj crnoj listi.'],
  ],
  'kosmajac vs zoki': [
    ['Znam tačno šta je tvoj sledeći potez.', 'KORNERAAA!'],
  ],
  'kosmajac vs luka': [
    ['Vidim ti misli.', 'To su tokeni. I nisu džabe.'],
  ],
  'kumara vs mare': [
    ['Ne hrani mi slona.', 'Kasno. Zalepljen je za pod.'],
  ],
};

export const TAUNTS = {
  zebi: {
    opens: ['Sedi. Insistiram.', 'Moja stolica ima bolje držanje od tebe.'],
    answers: ['Tebe rešavam bez ustajanja.', 'Njiiiha!'],
  },
  slavko: {
    opens: ['Ko izgubi, plaća sledeću partiju stonog.', 'Pazi gde staješ.'],
    answers: ['Manje priče. Sto je slobodan za pet minuta.', 'Zavrteću te kao golmana.'],
  },
  djox: {
    opens: ['Ti si mi zagrevanje.', 'Dvesta kila kaže da gubiš.'],
    answers: ['Je l\' ti uopšte dižeš?', 'Dižem te sa klupe. Tri ponavljanja.'],
  },
  gari: {
    opens: ['Stoj mirno, nameštam loptu.', 'Izvini se mesecu u moje ime.'],
    answers: ['SIUUU!', 'Lep govor. Sad stani na gol.'],
  },
  luka: {
    opens: ['Simulacija je gotova. Gubiš.', 'Generišem tvoj poraz. Sačekaj malo.'],
    answers: ['Potpuno si u pravu! Svejedno gubiš.', 'Kakvo bacanje tokena.'],
  },
  saki: {
    opens: ['Uskoro si istorija.', 'Otvori knjigu. Strana prva: bol.'],
    answers: ['Istorija te neće pamtiti.', 'Znam bolji vic. Ti si u njemu.'],
  },
  dragan: {
    opens: ['Pridrži mi pivo. Ma ne, vrati ga.', 'Još jedno bure i počinjemo.'],
    answers: ['Vidim vas dvojicu. Obojica gubite.', 'Živeli! U tvoj poraz.'],
  },
  ludaja: {
    opens: ['Tebi treba nova glava.', 'Sezona bundeva traje cele godine.'],
    answers: ['Zvučiš šuplje. Znam ja šta je šuplje.', 'Od tebe ide odlična pita.'],
  },
  zoki: {
    opens: ['Ne bih ja iz kornera... ma bih!', 'Ja na poslu koristim glavu. Videćeš.'],
    answers: ['KORNER!', 'Prvo glavom, pa onda pitanja.'],
  },
  kosmajac: {
    opens: ['Razmišljaš o bežanju. Pametno.', 'Gledaj me u oči.'],
    answers: ['Znam da to misliš. Čitam te.', 'Promenićeš mišljenje. Ja ću ti ga promeniti.'],
  },
  kare: {
    opens: ['Čuvaj članke.', 'Imaš kostobrane? Trebaće ti.'],
    answers: ['Golčina se učitava.', 'Žali se sudiji.'],
  },
  mare: {
    opens: ['Nas dvoje ćemo se baš zbližiti.', 'Šmrk. Aaah. Može.'],
    answers: ['Zalepiću te za pod.', 'Šta kažeš? Duvam lepak, ne čujem.'],
  },
  kumara: {
    opens: ['Moj tigar danas nije jeo.', 'Trideset ortaka iz Tajlanda hoće da skoči na tebe.'],
    answers: ['Reci to slonu.', 'Drž\' ga!'],
  },
  vladimir: {
    opens: ['Nemaš upisane sate.', 'To će biti 5000 dinara.'],
    answers: ['Ovo upisujem pod "lak posao".', 'Za to sleduje kazna.'],
  },
  neven: {
    opens: ['Imam tri tiketa za tebe. Svi su hitni.', 'Tvoj poraz je već u ovom sprintu.'],
    answers: ['Upiši to u tiket.', 'Ne nerviraj me. Pocrveneću.'],
  },
  mirta: {
    opens: ['Četiri crvene i gotov si.', 'Imam petnaest sekundi. Dosta mi je.'],
    answers: ['Požuri, nemam ceo dan.', 'Čekaj samo da popijem svoje.'],
  },
  kofi: {
    opens: ['Ova pesma je za tebe. Kratka je.', 'Sad ćeš da igraš kako ja sviram.'],
    answers: ['Falširaš.', 'Prava visina se ne meri metrom.'],
  },
  rajs: {
    opens: ['Drži se za nešto. Dižem arenu.', 'Imam jaje sa svojim likom. Hvataj!'],
    answers: ['Sad će sve da klizi na tvoju stranu.', 'Pazi na sto. Ume da poleti.'],
  },
};

// WINS     : what the winner of a 3D fight says, by name.
export const WINS = {
  zebi: ['Ustaj polako. Ja ću da sednem.'],
  slavko: ['Sledeća partija stonog je na tvoj račun.'],
  djox: ['Odmori dva minuta, pa druga serija.'],
  gari: ['Pravo u rašlje. Golman nema šta da traži.'],
  luka: ['Ishod je bio u promptu od početka.'],
  saki: ['Ovo ide u udžbenike. Poglavlje: tvoj pad.'],
  dragan: ['Ova runda je na tebi. Duplo.'],
  ludaja: ['Od tebe ispade dobra čorba.'],
  zoki: ['Korner, glava, gol. Ništa lakše.'],
  kosmajac: ['Znam šta misliš: revanš. Ne pomaže.'],
  kare: ['Tri nula. Sudija nema primedbe.'],
  mare: ['Ostani dole. Pod ti lepo stoji.'],
  kumara: ['Tigar je sit, slon aplaudira.'],
  neven: ['Tiket zatvoren. Rešenje: ti na podu.'],
  mirta: ['Gotovo pre isteka vremena. Kao i uvek.'],
  kofi: ['Bis ne sviram. Jednom je dovoljno.'],
  rajs: ['Arena se vraća na mesto. Ti ostaješ dole.'],
  vladimir: ['Poraz je upisan. Račun stiže mejlom.'],
};
