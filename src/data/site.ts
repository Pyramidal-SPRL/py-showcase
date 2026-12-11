/*
 * The facts the site states, in one place. Company details as on ez-link.be (EZ Link/el-showcase/src/data/site.ts),
 * the team as on the business cards (supports/sources/cards.py).
 */

export const SITE = {
  url: "https://pyramidal.be",
  name: "Pyramidal",
  locale: "fr_BE",
};

export const COMPANY = {
  name: "Pyramidal SRL",
  street: "Rue Reine Astrid 44",
  postcode: "4260",
  town: "Ciplet",
  country: "Belgique",
  vat: "BE 0891.995.172",
  enterprise: "0891.995.172",
  representative: "Yves Delvaux, administrateur",
  email: "info@pyramidal.be",
  support: "support@pyramidal.be",
  phone: { label: "+32 (0) 496 26 65 69", href: "tel:+32496266569", schema: "+32 496 26 65 69" },
  hours: "Du lundi au vendredi, de 9 h à 17 h",
  since: 2007,
};

export const EZ_LINK = "https://ez-link.be";

export const mailto = (address: string, subject?: string) =>
  subject ? `mailto:${address}?subject=${encodeURIComponent(subject)}` : `mailto:${address}`;

/** The EZ software, one line each, as ez-link.be presents them. */
export const SOFTWARE = [
  { name: "EZ Diablink", line: "Pour les centres de convention diabète.", href: `${EZ_LINK}/ez-diablink` },
  { name: "EZ Convention", line: "Pour toutes les autres conventions INAMI.", href: `${EZ_LINK}/ez-convention` },
  { name: "EZ Agreement", line: "Les demandes d'accord par MyCareNet, à partir de 2027.", href: `${EZ_LINK}/ez-agreement` },
];

/** A few landmarks. 20+ and 40+ are the figures published on ez-link.be. */
export const FIGURES = [
  { value: String(COMPANY.since), label: "Création de Pyramidal" },
  { value: "20+", label: "Années d'expérience des conventions INAMI" },
  { value: "40+", label: "Sites hospitaliers équipés en Belgique" },
];

export const TEAM = [
  { name: "Yves Delvaux", role: "Direction & relations clients", initials: "YD" },
  { name: "Coralie Gillard", role: "Développement & support", initials: "CG" },
  { name: "Gaspard Delvaux", role: "Développement & support", initials: "GD" },
];
