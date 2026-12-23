import React, { createContext, useContext, useMemo } from "react";
import enCommon from "../../lib/i18n/locales/en/common.json";
import enAuth from "../../lib/i18n/locales/en/auth.json";
import enPOS from "../../lib/i18n/locales/en/pos.json";
import enInventory from "../../lib/i18n/locales/en/inventory.json";
import enReports from "../../lib/i18n/locales/en/reports.json";
import enValidation from "../../lib/i18n/locales/en/validation.json";

export type Language = "en";
export type Namespace =
  | "common"
  | "auth"
  | "pos"
  | "inventory"
  | "reports"
  | "validation";

type TranslationOptions = Record<string, unknown> & {
  defaultValue?: string;
  ns?: Namespace | Namespace[];
};

export type Translate = (
  key: string,
  defaultValueOrOptions?: string | TranslationOptions,
  options?: TranslationOptions,
) => string;

type LanguageContextType = {
  language: Language;
  setLanguage: (language: Language) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  isRTL: false;
  isLoading: false;
  t: Translate;
};

const resources: Record<Namespace, unknown> = {
  common: enCommon,
  auth: enAuth,
  pos: enPOS,
  inventory: enInventory,
  reports: enReports,
  validation: enValidation,
};

function nestedValue(source: unknown, path: string): string | undefined {
  let value: unknown = source;
  for (const part of path.split(".")) {
    if (!value || typeof value !== "object") return undefined;
    value = (value as Record<string, unknown>)[part];
  }
  return typeof value === "string" ? value : undefined;
}

function interpolate(text: string, values: TranslationOptions) {
  return text.replace(/{{\s*([^}]+)\s*}}/g, (_, rawKey: string) => {
    const value = values[rawKey.trim()];
    return value == null ? "" : String(value);
  });
}

function humanize(key: string) {
  const value = key.split(/[.:]/).at(-1) ?? key;
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (character) => character.toUpperCase());
}

function createTranslator(defaultNamespaces: Namespace[] = ["common"]): Translate {
  return (key, defaultValueOrOptions, additionalOptions) => {
    const suppliedOptions =
      typeof defaultValueOrOptions === "object" ? defaultValueOrOptions : {};
    const options = { ...suppliedOptions, ...additionalOptions };
    const fallback =
      typeof defaultValueOrOptions === "string"
        ? defaultValueOrOptions
        : options.defaultValue;

    const [prefix, prefixedKey] = key.includes(":")
      ? key.split(/:(.+)/, 2)
      : [undefined, undefined];
    const requestedNamespaces = options.ns
      ? Array.isArray(options.ns)
        ? options.ns
        : [options.ns]
      : defaultNamespaces;
    const namespaces: Namespace[] = prefix && prefix in resources
      ? [prefix as Namespace]
      : [...requestedNamespaces, ...(Object.keys(resources) as Namespace[])];
    const lookupKey = prefixedKey ?? key;

    let translated: string | undefined;
    for (const namespace of [...new Set(namespaces)]) {
      translated = nestedValue(resources[namespace], lookupKey);
      if (!translated && lookupKey.startsWith(`${namespace}.`)) {
        translated = nestedValue(
          resources[namespace],
          lookupKey.slice(namespace.length + 1),
        );
      }
      if (translated) break;
    }

    return interpolate(translated ?? fallback ?? humanize(key), options);
  };
}

const englishTranslator = createTranslator();
const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const value = useMemo<LanguageContextType>(
    () => ({
      language: "en",
      setLanguage: async () => undefined,
      toggleLanguage: async () => undefined,
      isRTL: false,
      isLoading: false,
      t: englishTranslator,
    }),
    [],
  );

  React.useEffect(() => {
    localStorage.setItem("grillq:language", "en");
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  }, []);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}

export function useTranslation(namespace?: Namespace | Namespace[]) {
  const namespaceKey = Array.isArray(namespace)
    ? namespace.join("|")
    : namespace ?? "common";
  const t = useMemo(
    () => createTranslator(namespaceKey.split("|") as Namespace[]),
    [namespaceKey],
  );
  return { t, i18n: { language: "en" } };
}
