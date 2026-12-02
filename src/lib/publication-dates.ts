import type { Locale } from "@/i18n/config";
import { alternatePath } from "@/i18n/routes";

/** This release updated the public navigation and editorial markup in both editions. */
export const PUBLIC_SITE_REVISION = "2026-12-02";

/** First releases from the main-branch history, listed by Polish content slug. */
const publicationGroups = {
  "atlas": [
    ["2026-10-01", "2026-10-03", [
      "dziaders-grillowy dziaders-parkingowy dziaders-budowlany dziaders-motoryzacyjny",
      "dziaders-wakacyjny dziaders-facebookowy dziaders-smart-home dziaders-dzialkowy",
      "dziaders-wedkarski dziaders-korporacyjny dziaders-zeglarski dziaders-grzybiarski",
      "dziaders-przygraniczny dziaders-oszczednosciowy dziaders-uzdrowiskowy dziaders-gorski",
      "dziaders-festiwalowy dziaders-golebiarz dziaders-jurajski dziaders-meteorologiczny",
      "dziaders-krupowkowy dziaders-bieszczadzki",
    ].join(" ")],
    ["2026-10-02", "2026-10-03", [
      "dziaders-weselny dziaders-wigilijny dziaders-parapetowy dziaders-kolejkowy dziaders-kibicowski",
      "dziaders-kempingowy",
    ].join(" ")],
  ],
  "slownik": [
    ["2026-10-01", "2026-10-03", [
      "to-sie-jeszcze-przyda panie za-moich-czasow kiedys-to-byly-zimy ja-nie-potrzebuje-instrukcji",
      "ile-pan-za-to-dal nie-ruszaj-mam-to-poustawiane kto-panu-to-tak-zrobil tego-juz-teraz-nie-robia",
      "diesel-to-jest-diesel nie-tak-sie-rozpala karkowka-musi-swoje-odstac to-jest-moje-miejsce",
      "kiedys-to-sie-pracowalo zrobmy-calla pozdrawiam-serdecznie udostepnij-zanim-usuna kto-pamieta",
      "ja-te-miejsca-znam-od-czterdziestu-lat bedzie-padac-czuje-w-kolanie taka-byla dzis-nie-braly",
      "zgas-swiatlo-prad-nie-jest-za-darmo rzuce-wszystko-i-wyjade-w-bieszczady wnuczek-mi-to-ustawil",
      "a-ile-pali",
    ].join(" ")],
    ["2026-10-02", "2026-10-03", [
      "ja-tylko-zapytac ja-tu-stalem moze-by-tak-druga-kase-otworzyli kto-to-tak-zaparkowal",
      "w-niemczech-to-by oryginal-niemiecki to-sie-rozjezdzi nie-po-to-kupowalem ja-bym-to-strzelil",
      "sedzia-kalosz cicho-bo-ryby-sploszysz a-gdzie-jest-pilot dobrze-karmili pusc-pan-cos-normalnego",
      "znowu-puszczaja-kevina umawialismy-sie-ze-bez-prezentow a-to-do-kogo ja-tam-w-oknie-nie-siedze",
      "trzeba-wypoziomowac a-prad-jest-w-cenie swoje-bez-chemii wyslalem-ci-maila mowili-w-telewizji",
      "w-gazetce-bylo-taniej",
    ].join(" ")],
    ["2026-11-20", "2026-11-20", [
      "to-jest-na-wczoraj w-nawiazaniu-do-rozmowy-telefonicznej w-stodole-mieszkasz",
      "dopoki-mieszkasz-pod-moim-dachem ja-w-twoim-wieku pieniadze-nie-rosna-na-drzewach",
      "co-ludzie-powiedza do-wesela-sie-zagoi",
    ].join(" ")],
  ],
  "kalendarz": [
    ["2026-11-20", "2026-11-20", [
      "dzien-zapowiedzi-wyniesienia-choinki dzien-pilota-w-folii dzien-skrobania-szyb",
      "dzien-odczytu-licznika dzien-rozgrzewania-silnika dzien-termometru-za-oknem",
      "dzien-sortowania-srubek dzien-kwiatow-z-przeceny dzien-kabli-rozruchowych dzien-zamykania-drzwi",
      "dzien-kartonu-od-telewizora dzien-pierwszej-wizyty-na-dzialce",
      "dzien-wynoszenia-parawanu-z-piwnicy dzien-zegara-w-samochodzie dzien-tego-samego-zartu",
      "dzien-pierwszego-koszenia dzien-swojego-diagnosty dzien-mycia-auta-w-sobote dzien-szczypiec",
      "dzien-rozpalania-bez-podpalki dzien-bialej-skarpety dzien-wspominania-majowki dzien-cukinii",
      "dzien-weza-ogrodowego dzien-krawata-na-czole dzien-termosu dzien-otwartego-okna dzien-parawanu",
      "dzien-poziomowania-przyczepy dzien-ryby-za-sto-gramow dzien-objazdu-przez-pole",
      "dzien-pocztowki-z-wakacji dzien-pomidora-z-dzialki dzien-ostatniego-grilla-przed-szkola",
      "dzien-zeszytu-w-kratke dzien-sloikow dzien-milczacego-grzybiarza",
      "dzien-reklamowki-z-reklamowkami dzien-otwarcia-instytutu narodowy-dzien-spisu",
      "dzien-zimowych-opon swiatowy-dzien-kabla-nieznanego-przeznaczenia dzien-zegara-w-piekarniku",
      "dzien-uszczelniania-okien dzien-odpowietrzania-kaloryfera dzien-kartki-za-wycieraczka",
      "dzien-swetra-zamiast-kaloryfera dzien-szukania-ozdob dzien-rozplatywania-lampek",
      "dzien-karpia-w-wannie dzien-choinki-z-trzech-stron dzien-planowania-sylwestra-w-domu",
    ].join(" ")],
  ],
  "czy-to-juz-dziaderstwo": [
    ["2026-10-02", "2026-10-03", [
      "klucze-w-zamku kartony-po-sprzetach halo-w-wiadomosci recznik-na-lezaku stek-za-drogi",
      "mecz-z-radiem mycie-w-sobote kontrola-segregacji biuro-o-6-40 duza-czcionka zeszyt-weselny",
      "wstawanie-w-samolocie reklamowki-w-kieszeni folia-na-fotelach segregator-instrukcji kto-mowi",
      "kalkulator-z-drukarka dzien-dobry zdjecie-telewizora smacznego przecena-pieczywa",
      "klodka-na-termostacie zegar-w-samochodzie wielkie-litery kubek-szefa rekord-nad-morze",
      "lawka-pod-blokiem rozmowy-na-glosniku kolejka-przed-otwarciem prasowany-papier",
    ].join(" ")],
    ["2026-11-20", "2026-11-20", [
      "administrator-bez-zaproszenia w-2014-nie-dzialalo regulamin-z-grupy-osiedlowej",
      "szczypce-za-zgoda fachowa-rada-na-zamowienie playlista-zamknieta-w-2010",
    ].join(" ")],
  ],
  "muzeum": [
    ["2026-10-11", "2026-10-11", [
      "kabel-nieznanego-przeznaczenia pilot-bez-telewizora sloik-ze-srubkami karton-po-sprzecie",
      "ladowarka-do-starego-telefonu instrukcja-do-niczego",
    ].join(" ")],
  ],
  "okazje": [
    ["2026-10-11", "2026-10-11", [
      "wigilia wesele majowka",
    ].join(" ")],
    ["2026-11-20", "2026-11-20", [
      "dzien-dziadka dzien-tesciowej dzien-mezczyzn dzien-ojca dzien-chlopaka imieniny",
    ].join(" ")],
  ],
  "slownik-mlodziezowy": [
    ["2026-11-20", "2026-11-20", [
      "67 aura cringe delulu fr goat idk larp lowkey pov rizz sigma skibidi slay sybau szponcic tbh",
      "tuff twin unc",
    ].join(" ")],
  ],
} as const;

const publicationDates = new Map<string, Record<Locale, string>>([
  ["/dziaders", { pl: "2026-10-11", sl: "2026-10-11" }],
  ["/dziaders/kobieta", { pl: "2026-11-12", sl: "2026-11-12" }],
  ["/dziaders/boomer", { pl: "2026-11-20", sl: "2026-11-20" }],
  ["/atlas/gatunki-pokrewne", { pl: "2026-11-20", sl: "2026-11-20" }],
]);

for (const [section, groups] of Object.entries(publicationGroups)) {
  for (const [pl, sl, slugs] of groups) {
    for (const slug of slugs.split(" ")) publicationDates.set(`/${section}/${slug}`, { pl, sl });
  }
}

/** Latest known public revision, including a newer publication or editorial update. */
export function publicRevision(...dates: (string | undefined)[]) {
  return dates.reduce<string>((latest, date) => date && date > latest ? date : latest, PUBLIC_SITE_REVISION);
}

export function publicationDate(path: string, locale: Locale) {
  return publicationDates.get(alternatePath(path, locale, "pl"))?.[locale];
}

export function articleDates(path: string, locale: Locale, published = publicationDate(path, locale), modified?: string) {
  return { datePublished: published, dateModified: publicRevision(published, modified) };
}
