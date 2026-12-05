import { defineCopy } from "@/i18n/copy";
import type { StatisticsCopy } from "@/lib/admin/statistics";

type Copy = {
  title: string;
  range: string;
  from: string;
  to: string;
  days: (n: number) => string;
  apply: string;
  dates: string;
  invalid: string;
  loading: string;
  missingMigration: string;
  unavailable: string;
  empty: string;
  noAverage: string;
  trends: string;
  trendNote: string;
  trendValues: string;
  period: string;
  operations: string;
  csv: string;
  series: Record<"accounts" | "results" | "verdicts" | "sightings" | "calendar", string>;
  traffic: Record<"title" | "description" | "unconfigured" | "unavailable" | "pageviews" | "visitors" | "visits" | "events" | "noEvents", string>;
  modes: Record<string, string>;
  statuses: Record<string, string>;
  actions: Record<string, string>;
  kinds: Record<string, string>;
  editions: Record<string, string>;
  sections: StatisticsCopy;
};

export const STATISTICS_COPY = defineCopy<Copy>({
  pl: {
    title: "Statystyki",
    range: "Zakres dat",
    from: "Od",
    to: "Do",
    days: (n) => `${n} dni`,
    apply: "Pokaż",
    dates: "Daty włącznie, według czasu warszawskiego. Dzisiejsze dane są niepełne.",
    invalid: "Nieprawidłowy zakres. Wybierz maksymalnie 90 dni od 1 stycznia 2026 do dziś. Poniżej pokazano zakres domyślny lub wybrane ustawienie.",
    loading: "Wczytywanie statystyk…",
    missingMigration: "Brak funkcji statystyk w Supabase. Zastosuj migrację panelu statystyk.",
    unavailable: "Dane chwilowo niedostępne.",
    empty: "Brak rekordów.",
    noAverage: "Brak wyników",
    trends: "Trendy",
    trendNote: "Słupki mają osobną skalę w każdej serii. Dłuższe zakresy pokazano w blokach po 7 dni.",
    trendValues: "Pokaż wartości",
    period: "Okres",
    operations: "Stan usług i operacje",
    csv: "Pobierz dane Supabase (CSV)",
    series: { accounts: "Rejestracje", results: "Wyniki w Spisie", verdicts: "Głosy Komisji", sightings: "Obserwacje", calendar: "Kartki" },
    traffic: {
      title: "Ruch w serwisie",
      description: "Umami · obie edycje łącznie, w wybranym okresie.",
      unconfigured: "Nie skonfigurowano odczytu danych z Umami.",
      unavailable: "Dane Umami chwilowo niedostępne.",
      pageviews: "Odsłony", visitors: "Unikalni odwiedzający", visits: "Wizyty",
      events: "Rozpoznane zdarzenia wśród 25 najczęstszych",
      noEvents: "Brak rozpoznanych zdarzeń w zestawieniu.",
    },
    modes: { self: "Badanie własne", proxy: "Wywiad rodzinny", table: "Badanie przy stole", legacy: "Archiwalne IBD-T1", other: "Pozostałe" },
    statuses: { nowe: "Nowe", przyjete: "Przyjęte", odrzucone: "Odrzucone" },
    actions: {
      kartka: "Kartki kalendarza", szukaj: "Wyszukiwania", rozmowki: "Wypowiedzi z Rozmówek",
      "rozmowki-glos": "Odtworzenia głosowe Rozmówek", "bingo-karta": "Karty bingo", "bingo-pole": "Skreślenia w bingo",
      bingo: "Wygrane w bingo", egzamin: "Egzaminy terenowe", klakson: "Trąbienia", certyfikat: "Certyfikaty",
      udostepnienie: "Udostępnienia", superinteligencja: "Odpowiedzi Superinteligencji", "superinteligencja-znowu": "Ponowne odpowiedzi Superinteligencji",
    },
    kinds: { rozmowki: "Rozmówki", bingo: "Bingo", egzamin: "Egzaminy terenowe" },
    editions: { pl: "Polska", sl: "Słoweńska" },
    sections: {
      accounts: {
        title: "Konta", description: "Bieżący rejestr Supabase Auth.",
        metrics: { current: "Konta obecnie", registered: "Rejestracje w okresie" }, breakdowns: {},
      },
      results: {
        title: "Narodowy Spis Dziadersów", description: "Zanonimizowane wyniki zapisane w Spisie. Średnia obejmuje wszystkie tryby, a krzyżówka liczy się do dwóch gatunków.",
        metrics: { lifetime: "Wyniki od początku", recorded: "Wyniki w okresie", average: "Średni wynik w okresie (pkt)", retakes: "Powtórki w okresie", hybrids: "Krzyżówki w okresie" },
        breakdowns: { modes: "Tryby w okresie", species: "Najczęstsze rozpoznania w okresie", regions: "Najczęściej wskazywane województwa w okresie" },
      },
      verdicts: {
        title: "Głosy Komisji Orzekającej", description: "",
        metrics: { lifetime: "Głosy od początku", votes: "Głosy w okresie", linkedVotes: "Głosy w okresie nadal przypisane do kont" },
        breakdowns: { choices: "Orzeczenia w okresie", cases: "Najczęściej oceniane sprawy w okresie" },
      },
      submissions: {
        title: "Zgłoszenia do Komisji", description: "",
        metrics: { received: "Zachowane zgłoszenia z okresu", pending: "Oczekujące obecnie" },
        breakdowns: { statuses: "Bieżący status zgłoszeń z okresu" },
      },
      sightings: {
        title: "Obserwacje terenowe", description: "Według daty obserwacji, na podstawie zachowanych zgłoszeń.",
        metrics: { reported: "Obserwacje w okresie", observers: "Obserwatorzy w okresie" },
        breakdowns: { species: "Najczęściej obserwowane gatunki w okresie", regions: "Najczęstsze województwa w okresie" },
      },
      tallies: {
        title: "Liczniki aktywności", description: "",
        metrics: {}, breakdowns: { actions: "Zarejestrowane aktywności w okresie" },
      },
      savedItems: {
        title: "Zakładki", description: "",
        metrics: { current: "Zakładki obecnie", added: "Zachowane zakładki z okresu" },
        breakdowns: { kinds: "Zachowane zakładki z okresu według typu" },
      },
      savedResults: {
        title: "Zapisane wyniki", description: "",
        metrics: { current: "Zapisy obecnie", added: "Zachowane zapisy z okresu" }, breakdowns: {},
      },
      groups: {
        title: "Rankingi rodzinne i zespoły", description: "Po wygaśnięciu i usunięciu grupy znikają też jej wpisy. Liczniki okresowe obejmują zachowane rekordy.",
        metrics: { activeFamilies: "Aktywne rankingi rodzinne", activeTeams: "Aktywne zespoły", activeMembers: "Wpisy w aktywnych grupach", createdFamilies: "Rankingi rodzinne utworzone w okresie", createdTeams: "Zespoły utworzone w okresie", joins: "Wpisy dodane w okresie" },
        breakdowns: {},
      },
      words: {
        title: "Dziaderskie Słowo Roku", description: "",
        metrics: { votes: "Głosy w okresie" }, breakdowns: { years: "Głosy w okresie według edycji plebiscytu", nominees: "Najczęściej wybierane hasła w okresie" },
      },
      calendar: {
        title: "Kartka z kalendarza", description: "Na podstawie kartek zachowanych na kontach.",
        metrics: { pages: "Zerwane kartki w okresie", readers: "Czytelnicy w okresie" }, breakdowns: {},
      },
      profileNewsletter: {
        title: "Biuletyn dla posiadaczy kont", description: "",
        metrics: { active: "Aktywne zgody obecnie", optedIn: "Nadal aktywne zgody z okresu" }, breakdowns: {},
      },
      guestNewsletter: {
        title: "Biuletyn bez konta", description: "Zapisy i potwierdzenia w okresie obejmują zachowane rekordy.",
        metrics: { confirmed: "Potwierdzone zapisy obecnie", pending: "Niepotwierdzone obecnie", signedUp: "Zapisy w okresie", confirmedInRange: "Potwierdzenia w okresie" },
        breakdowns: { editions: "Bieżące potwierdzone zapisy według wydania" },
      },
      issues: {
        title: "Wysyłka Biuletynu", description: "Według początku tygodnia wydania. Liczba wysłanych wiadomości pochodzi z raportu wysyłki.",
        metrics: { issues: "Zarejestrowane wydania w okresie", recipients: "Odbiorcy zsumowani po wydaniach w okresie", sent: "Wysłane wiadomości w okresie" }, breakdowns: {},
      },
    },
  },
  sl: {
    title: "Statistika",
    range: "Datumsko obdobje",
    from: "Od",
    to: "Do",
    days: (n) => `${n} dni`,
    apply: "Prikaži",
    dates: "Oba datuma sta vključena. Velja varšavski čas. Današnji podatki so nepopolni.",
    invalid: "Neveljavno obdobje. Izberi največ 90 dni od 1. januarja 2026 do danes. Spodaj je prikazano privzeto obdobje ali izbrana nastavitev.",
    loading: "Nalaganje statistike …",
    missingMigration: "V Supabase manjka statistična funkcija. Uporabi selitev za statistično nadzorno ploščo.",
    unavailable: "Podatki trenutno niso na voljo.",
    empty: "Ni zapisov.",
    noAverage: "Ni izvidov",
    trends: "Gibanje",
    trendNote: "Vsaka vrsta ima svoje merilo. Pri daljših obdobjih so dnevi združeni v sedemdnevne skupine.",
    trendValues: "Prikaži vrednosti",
    period: "Obdobje",
    operations: "Stanje storitev in opravila",
    csv: "Prenesi podatke iz Supabase (CSV)",
    series: { accounts: "Registracije", results: "Izvidi v popisu", verdicts: "Glasovi komisije", sightings: "Opazovanja", calendar: "Listi" },
    traffic: {
      title: "Obisk strani",
      description: "Umami · obe izdaji skupaj v izbranem obdobju.",
      unconfigured: "Branje podatkov iz Umamija še ni nastavljeno.",
      unavailable: "Podatki iz Umamija trenutno niso na voljo.",
      pageviews: "Ogledi strani", visitors: "Enkratni obiskovalci", visits: "Obiski",
      events: "Prepoznani dogodki med 25 najpogostejšimi",
      noEvents: "Na seznamu ni prepoznanih dogodkov.",
    },
    modes: { self: "Samopregled", proxy: "Heteroanamneza", table: "Pregled pri mizi", legacy: "Arhivski IBD-T1", other: "Drugo" },
    statuses: { nowe: "Nove", przyjete: "Sprejete", odrzucone: "Zavrnjene" },
    actions: {
      kartka: "Listi s koledarja", szukaj: "Iskanja", rozmowki: "Izreki iz pogovornika",
      "rozmowki-glos": "Glasovna predvajanja v pogovorniku", "bingo-karta": "Kartice za bingo", "bingo-pole": "Prečrtana polja v bingu",
      bingo: "Zmage v bingu", egzamin: "Terenski izpiti", klakson: "Trobljenja", certyfikat: "Certifikati",
      udostepnienie: "Delitve", superinteligencja: "Odgovori superinteligence", "superinteligencja-znowu": "Ponovni odgovori superinteligence",
    },
    kinds: { rozmowki: "Pogovornik", bingo: "Bingo", egzamin: "Terenski izpiti" },
    editions: { pl: "Poljska", sl: "Slovenska" },
    sections: {
      accounts: {
        title: "Računi", description: "Trenutni register Supabase Auth.",
        metrics: { current: "Trenutno število računov", registered: "Registracije v obdobju" }, breakdowns: {},
      },
      results: {
        title: "Nacionalni popis dziadersov", description: "Anonimizirani izvidi v popisu. Povprečje zajema vse načine pregleda, križanec pa je vštet v dve vrsti.",
        metrics: { lifetime: "Izvidi od začetka", recorded: "Izvidi v obdobju", average: "Povprečni rezultat v obdobju (točke)", retakes: "Ponovni pregledi v obdobju", hybrids: "Križanci v obdobju" },
        breakdowns: { modes: "Načini pregleda v obdobju", species: "Najpogostejše diagnoze v obdobju", regions: "Najpogosteje navedena vojvodstva v obdobju" },
      },
      verdicts: {
        title: "Glasovi Razsodne komisije", description: "",
        metrics: { lifetime: "Glasovi od začetka", votes: "Glasovi v obdobju", linkedVotes: "Glasovi v obdobju, ki so še povezani z računi" },
        breakdowns: { choices: "Razsodbe v obdobju", cases: "Zadeve z največ glasovi v obdobju" },
      },
      submissions: {
        title: "Predlogi zadev za komisijo", description: "",
        metrics: { received: "Ohranjeni predlogi iz obdobja", pending: "Trenutno v obravnavi" },
        breakdowns: { statuses: "Trenutno stanje predlogov iz obdobja" },
      },
      sightings: {
        title: "Terenska opazovanja", description: "Po datumu opazovanja, na podlagi ohranjenih prijav.",
        metrics: { reported: "Opazovanja v obdobju", observers: "Opazovalci v obdobju" },
        breakdowns: { species: "Najpogosteje opažene vrste v obdobju", regions: "Najpogostejša vojvodstva v obdobju" },
      },
      tallies: {
        title: "Števci dejavnosti", description: "",
        metrics: {}, breakdowns: { actions: "Zabeležene dejavnosti v obdobju" },
      },
      savedItems: {
        title: "Zaznamki", description: "",
        metrics: { current: "Trenutno število zaznamkov", added: "Ohranjeni zaznamki iz obdobja" },
        breakdowns: { kinds: "Ohranjeni zaznamki iz obdobja po vrsti" },
      },
      savedResults: {
        title: "Shranjeni izvidi", description: "",
        metrics: { current: "Trenutno število shranjenih izvidov", added: "Ohranjeni shranjeni izvidi iz obdobja" }, breakdowns: {},
      },
      groups: {
        title: "Družinske lestvice in ekipe", description: "Po poteku in izbrisu skupine se izbrišejo tudi njeni vpisi. Podatki za izbrano obdobje zajemajo ohranjene zapise.",
        metrics: { activeFamilies: "Aktivne družinske lestvice", activeTeams: "Aktivne ekipe", activeMembers: "Vpisi v aktivnih skupinah", createdFamilies: "Družinske lestvice, ustvarjene v obdobju", createdTeams: "Ekipe, ustvarjene v obdobju", joins: "Vpisi, dodani v obdobju" },
        breakdowns: {},
      },
      words: {
        title: "Dziaderska beseda leta", description: "",
        metrics: { votes: "Glasovi v obdobju" }, breakdowns: { years: "Glasovi v obdobju po letu glasovanja", nominees: "Najpogosteje izbrani izrazi v obdobju" },
      },
      calendar: {
        title: "Trgalni koledar", description: "Na podlagi listov, shranjenih v računih.",
        metrics: { pages: "Odtrgani listi v obdobju", readers: "Bralci v obdobju" }, breakdowns: {},
      },
      profileNewsletter: {
        title: "Bilten za imetnike računov", description: "",
        metrics: { active: "Trenutno veljavne privolitve", optedIn: "Še veljavne privolitve iz obdobja" }, breakdowns: {},
      },
      guestNewsletter: {
        title: "Bilten brez računa", description: "Prijave in potrditve v obdobju zajemajo ohranjene zapise.",
        metrics: { confirmed: "Trenutno potrjene prijave", pending: "Trenutno nepotrjene prijave", signedUp: "Prijave v obdobju", confirmedInRange: "Potrditve v obdobju" },
        breakdowns: { editions: "Trenutno potrjene prijave po izdaji" },
      },
      issues: {
        title: "Pošiljanje biltena", description: "Po začetku tedna izdaje. Število poslanih sporočil je povzeto iz poročila o pošiljanju.",
        metrics: { issues: "Evidentirane izdaje v obdobju", recipients: "Seštevek prejemnikov po izdajah v obdobju", sent: "Poslana sporočila v obdobju" }, breakdowns: {},
      },
    },
  },
});

export const EVENT_LABELS = defineCopy({
  pl: {
    "Test rozpoczęty": "Rozpoczęcie testu",
    "Test ukończony": "Ukończenie testu",
    "Gabinet ukończony": "Ukończenie gabinetu",
    "Badanie przy stole rozpoczęte": "Rozpoczęcie badania przy stole",
    "Spis: zapis odrzucony": "Odrzucenie zapisu w Spisie",
    "Egzamin rozpoczęty": "Rozpoczęcie egzaminu",
    "Egzamin ukończony": "Ukończenie egzaminu",
    "Wynik: próba udostępnienia": "Próba udostępnienia wyniku",
    "Wynik: przekazano": "Przekazanie wyniku",
    "Wynik: bez przekazania": "Nieprzekazanie wyniku",
    "Ranking: druga osoba": "Druga osoba w rankingu",
    "Badanie zespołu": "Zamówienie badania zespołu",
    "Biuletyn zamówiony": "Zamówienie Biuletynu",
    "Słowo Roku": "Głos na Słowo Roku",
    "Plan stołu: rozsadzenie Instytutu": "Wygenerowanie rozsadzenia Instytutu",
    "Plan stołu: przesadzenie": "Zmiana miejsca przy stole",
    "Plan stołu: protokół": "Otwarcie protokołu rozsadzenia",
    "Lanie wosku": "Lanie wosku",
    "Udostępnienie": "Udostępnienie",
    "Bingo": "Bingo",
    "Druk": "Druk",
    "Rozmówki": "Rozmówki",
    "Superinteligencja": "Superinteligencja",
    "Osadzenie": "Osadzenie",
    "Profil": "Profil",
    "Życzenia": "Życzenia",
  },
  sl: {
    "Test rozpoczęty": "Začetek testa",
    "Test ukończony": "Zaključek testa",
    "Gabinet ukończony": "Zaključek pregleda v ordinaciji",
    "Badanie przy stole rozpoczęte": "Začetek pregleda pri mizi",
    "Spis: zapis odrzucony": "Zavrnjen zapis v popisu",
    "Egzamin rozpoczęty": "Začetek izpita",
    "Egzamin ukończony": "Zaključek izpita",
    "Wynik: próba udostępnienia": "Poskus delitve izvida",
    "Wynik: przekazano": "Izvid predan",
    "Wynik: bez przekazania": "Izvid ni bil predan",
    "Ranking: druga osoba": "Druga oseba na lestvici",
    "Badanie zespołu": "Naročilo ekipnega pregleda",
    "Biuletyn zamówiony": "Naročilo biltena",
    "Słowo Roku": "Glas za besedo leta",
    "Plan stołu: rozsadzenie Instytutu": "Izdelava sedežnega reda Inštituta",
    "Plan stołu: przesadzenie": "Menjava sedeža pri mizi",
    "Plan stołu: protokół": "Odprtje zapisnika o sedežnem redu",
    "Lanie wosku": "Vlivanje voska",
    "Udostępnienie": "Delitev",
    "Bingo": "Bingo",
    "Druk": "Tisk",
    "Rozmówki": "Pogovornik",
    "Superinteligencja": "Superinteligenca",
    "Osadzenie": "Vdelava",
    "Profil": "Profil",
    "Życzenia": "Voščila",
  },
});
