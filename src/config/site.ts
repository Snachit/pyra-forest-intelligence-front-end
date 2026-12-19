/**
 * Site-wide settings, including the author credit shown in the footer and the
 * page metadata. Leave a field empty and it is simply not shown.
 */
export const site = {
  name: "PYRA — Forest Intelligence",
  shortName: "PYRA",
  description:
    "PYRA estimates how large a wildfire could grow if one starts, using only information known before ignition. An academic machine-learning project built on an audited, synthetic dataset.",
  /** Public URL once deployed, e.g. https://pyra.example.com (used for share previews). */
  url: "",
  author: {
    name: "",
    github: "",
    linkedin: "",
    /** Optional link to the backend / ML repository. */
    repo: "",
  },
} as const;
