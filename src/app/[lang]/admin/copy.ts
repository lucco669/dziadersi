import { defineCopy } from "@/i18n/copy";

export const ADMIN_COPY = defineCopy({
  pl: {
    title: "Panel administracyjny",
    navigation: "Nawigacja panelu administracyjnego",
    overview: "Przegląd",
    loading: "Sprawdzanie dostępu do panelu…",
    signOut: "Wyloguj",
    viewSite: "Strona Instytutu",
    statistics: "Statystyki",
    statisticsDescription: "Sprawdź ruch w serwisie, aktywność i wyniki obu wydań.",
    operations: "Operacje",
    operationsDescription: "Sprawdź stan usług i zarządzaj działaniami serwisu.",
  },
  sl: {
    title: "Skrbniška nadzorna plošča",
    navigation: "Krmarjenje po skrbniški nadzorni plošči",
    overview: "Pregled",
    loading: "Preverjanje dostopa do nadzorne plošče …",
    signOut: "Odjava",
    viewSite: "Stran Inštituta",
    statistics: "Statistika",
    statisticsDescription: "Preveri obisk, dejavnost in rezultate obeh izdaj.",
    operations: "Operacije",
    operationsDescription: "Preveri stanje storitev in upravljaj opravila na spletišču.",
  },
});

export const ADMIN_SECTIONS = [
  { href: "/admin", label: "overview" },
  { href: "/admin/statystyki", label: "statistics", description: "statisticsDescription" },
  { href: "/admin/operacje", label: "operations", description: "operationsDescription" },
] as const;
