(function(){
  "use strict";

  window.AGENDA_TODAY_DATA = {
    byDay: {
      "04-05": {
        feast: {
          holiday: "Pasqua",
          holidayAlt: "Domenica di Pasqua",
          saint: "San Vincenzo Ferreri",
          saintType: "predicatore domenicano",
          saintBio: "Frate domenicano nato a Valencia nel XIV secolo, fu uno dei grandi predicatori del suo tempo e contribui a ricomporre il Grande Scisma d'Occidente.",
          saintQuote: null
        },
        history: {
          year: 1887,
          title: "Anne Sullivan riesce a far comprendere a Helen Keller il significato della parola \"water\".",
          text: "Una svolta decisiva nella formazione di Helen Keller: da quel momento il linguaggio comincia davvero ad aprirsi."
        },
        proverb: {
          original: "Arvi cioi cioi.",
          translation: "Aprile, piovere piovere.",
          note: "Detto breve e popolare: aprile e luminoso, ma capriccioso."
        },
        foodNote: "Essendo Pasqua, a Genova ci sta benissimo una torta pasqualina: legata alla tradizione ligure e perfetta anche da mangiare fredda il giorno dopo.",
        heroSubline: "Genova · domenica di Pasqua"
      },
      "04-06": {
        feast: {
          holiday: "Lunedi dell'Angelo",
          holidayAlt: "Pasquetta",
          saint: "San Guglielmo di Eskilsoe",
          saintType: "missionario e abate",
          saintBio: "Nato in Francia nel XII secolo, fu canonico a Parigi e venne chiamato in Danimarca per aiutare la riforma di varie comunita religiose. Divenne abate a Eskilsoe ed e ricordato per rigore, santita e perseveranza.",
          saintQuote: null
        },
        history: {
          year: 1896,
          title: "Si aprono ad Atene i primi Giochi Olimpici moderni.",
          text: "Una data perfetta per il 6 aprile: lo sport torna simbolicamente al centro della storia contemporanea."
        },
        proverb: {
          original: "Arvi cioi cioi.",
          translation: "Aprile, piovere piovere.",
          note: "Detto breve e popolare: aprile e luminoso, ma capriccioso."
        },
        foodNote: "Essendo Pasquetta, a Genova ci sta benissimo anche una torta pasqualina.",
        heroSubline: "Genova · lunedi di Pasquetta"
      },
      "04-07": {
        feast: {
          holiday: "Giornata mondiale della salute",
          holidayAlt: "World Health Day",
          saint: "San Giovanni Battista de La Salle",
          saintType: "educatore e patrono degli insegnanti",
          saintBio: "Sacerdote francese nato a Reims nel 1651, fondo i Fratelli delle Scuole Cristiane e fu un grande innovatore dell'educazione, soprattutto per i ragazzi poveri.",
          saintQuote: null
        },
        history: {
          year: 1948,
          title: "Nasce formalmente l'Organizzazione mondiale della sanita.",
          text: "Proprio per questo il 7 aprile e diventato la Giornata mondiale della salute."
        },
        proverb: {
          original: "A salute sensa denae a l'e 'na meza moutia.",
          translation: "La salute senza soldi e una mezza malattia.",
          note: "Proverbio amaro ma forte: sta benissimo con una giornata dedicata alla salute."
        },
        foodNote: "Giornata da tavola verde e leggera: asparagi, fave e piselli stanno benissimo anche in piatti semplici e primaverili.",
        heroSubline: "Genova · salute, luce e aria di primavera"
      },
      "04-08": {
        feast: {
          holiday: "Giornata internazionale del popolo Rom",
          holidayAlt: "International Roma Day",
          saint: "Santa Giulia Billiart",
          saintType: "educatrice e fondatrice",
          saintBio: "Nata in Francia nel 1751, dedico la vita all'educazione cristiana delle ragazze, fondo le Suore di Notre Dame de Namur e continuo a insegnare anche dopo anni di grave malattia.",
          saintQuote: null
        },
        history: {
          year: 1820,
          title: "Viene ritrovata sull'isola di Milo la Venere di Milo.",
          text: "Una delle statue piu celebri del mondo antico torna alla luce e comincia la sua storia moderna."
        },
        proverb: {
          original: "A megio mexinn-a a l'e o decotto de cantinn-a.",
          translation: "La miglior medicina e il decotto di cantina.",
          note: "Proverbio ironico e molto ligure: piu da sorriso che da ricetta."
        },
        foodNote: "Inizio aprile vuol dire primi profumi dolci di stagione: fragole e nespole cominciano a dare alla tavola un'aria piu chiara e leggera.",
        heroSubline: "Genova · primavera chiara e primi frutti"
      }
    },

    feastFallback: {
      title: "Oggi non ho ancora una ricorrenza compilata.",
      subtitle: "Sezione pronta per essere arricchita giorno per giorno.",
      bio: "La struttura e pronta: qui possiamo aggiungere santi, ricorrenze civili, frasi e piccole note storiche quando vuoi.",
      quote: null
    },

    historyFallbacks: [
      "Giornata buona per ricordare che ogni data puo avere una memoria, piccola o grande.",
      "Questa sezione e pronta per ospitare un fatto storico del giorno, locale o generale.",
      "Possiamo popolare questa parte con eventi di Genova, della Liguria o della storia mondiale."
    ],

    seasonRanges: [
      {
        start: "03-21",
        end: "04-15",
        id: "early-spring-genoa",
        title: "Primavera ligure in assestamento",
        text: "A Genova l'inizio di aprile e mite ma instabile: la luce cresce bene, il sole puo gia scaldare nelle ore centrali, ma la sera resta fresca e qualche pioggia resta sempre possibile."
      },
      {
        start: "04-16",
        end: "05-20",
        id: "late-spring-genoa",
        title: "Primavera piena",
        text: "La luce diventa piu generosa e la citta tende ad alleggerirsi. Restano possibili passaggi freschi o ventosi, ma la stagione si fa piu stabile e ariosa."
      },
      {
        start: "05-21",
        end: "06-20",
        id: "early-summer-genoa",
        title: "Verso l\'estate",
        text: "Le ore di luce sono lunghe e il clima invita a stare fuori. La sera puo ancora essere gradevole, ma il sole di giorno comincia a farsi sentire."
      },
      {
        start: "06-21",
        end: "08-31",
        id: "summer-genoa",
        title: "Estate ligure",
        text: "Periodo di luce piena, caldo crescente e giornate che invitano al mare o alle uscite serali. Da tenere d\'occhio afa e giornate molto luminose."
      },
      {
        start: "09-01",
        end: "10-15",
        id: "early-autumn-genoa",
        title: "Autunno ancora mite",
        text: "L\'estate lascia spazio a una luce piu morbida. Le giornate restano spesso piacevoli, ma aumentano i segnali di instabilita e i primi richiami dell\'autunno."
      },
      {
        start: "10-16",
        end: "11-30",
        id: "deep-autumn-genoa",
        title: "Autunno ligure",
        text: "Tempo piu mobile, aria piu umida e giornate che si accorciano in modo evidente. Periodo da vivere con piu attenzione a pioggia, vento e sbalzi."
      },
      {
        start: "12-01",
        end: "01-31",
        id: "winter-genoa",
        title: "Inverno mediterraneo",
        text: "A Genova l\'inverno ha una sua misura: luce breve, aria talvolta pungente e giornate che possono alternare cielo limpido, umidita e vento."
      },
      {
        start: "02-01",
        end: "03-20",
        id: "late-winter-genoa",
        title: "Fine inverno",
        text: "Il freddo puo ancora farsi sentire, ma la luce comincia a cambiare. E il tratto dell\'anno in cui si percepisce il ritorno della stagione nuova."
      }
    ],

    foodRanges: [
      {
        start: "03-21",
        end: "04-30",
        items: ["Asparagi", "Carciofi", "Fave", "Piselli", "Fragole", "Nespole"],
        note: "Periodo buono per sapori verdi, piatti piu leggeri e primi ingredienti davvero primaverili."
      },
      {
        start: "05-01",
        end: "06-30",
        items: ["Zucchine", "Ciliegie", "Albicocche", "Fagiolini", "Lattuga", "Basilico"],
        note: "La tavola diventa piu fresca, profumata e adatta a pranzi leggeri o serate all\'aperto."
      },
      {
        start: "07-01",
        end: "08-31",
        items: ["Pomodori", "Pesche", "Melone", "Anguria", "Cetrioli", "Fichi"],
        note: "Mesi di frutta acquosa, verdure piene e cucina semplice, estiva, immediata."
      },
      {
        start: "09-01",
        end: "10-31",
        items: ["Uva", "Funghi", "Zucca", "Fichi", "Pere", "Castagne"],
        note: "Sapori piu tondi e passaggio graduale verso piatti piu caldi e autunnali."
      },
      {
        start: "11-01",
        end: "01-31",
        items: ["Broccoli", "Cavolfiore", "Arance", "Mandarini", "Finocchi", "Carciofi"],
        note: "Stagione da cucina piu piena, comfort food e ingredienti robusti ma netti."
      },
      {
        start: "02-01",
        end: "03-20",
        items: ["Cavoli", "Spinaci", "Carciofi", "Arance", "Kiwi", "Bietole"],
        note: "Ultimo tratto dell\'inverno: tavola semplice, verdure forti e primi segnali di cambiamento."
      }
    ],

    practicalTips: [
      "Porta qualcosa di leggero per la sera: il giorno puo illudere, ma l\'aria cambia in fretta.",
      "Se esci nel pomeriggio, approfitta della luce lunga ma non fidarti troppo del cielo.",
      "Giornata adatta a una passeggiata o a una gita breve, meglio con una giacca nello zaino.",
      "La luce del tardo pomeriggio puo essere bellissima: sfruttala, ma occhio al vento.",
      "Muoviti leggero: in questa stagione conviene vestirsi a strati e non a scommessa."
    ],

    proverbFallbacks: [
      {
        original: "A-o tempo ghe veu o passo giusto.",
        translation: "Al tempo ci vuole il passo giusto.",
        note: "Un invito a prendere la giornata per quello che e, senza forzarla."
      },
      {
        original: "Pian pianin se va lontan.",
        translation: "Piano piano si va lontano.",
        note: "Buona chiusura di giornata: costanza piu che fretta."
      },
      {
        original: "Chi guarda o ce, no perde a via.",
        translation: "Chi guarda il cielo non perde la strada.",
        note: "Perfetto per una pagina che racconta il giorno."
      }
    ]
  };
})();
