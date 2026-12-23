/** Compatibility export for legacy imports in the English-only application. */
const english = {
  language: "en",
  changeLanguage: async () => undefined,
  t: (key: string, fallback?: string) => fallback ?? key,
};

export default english;
