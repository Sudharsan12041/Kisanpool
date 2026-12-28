import { useEffect, useState } from "react";
import { flowText } from "./flowText";
import { text } from "./i18n";
import { LanguageContext } from "./languageContext";

export function LanguageProvider({ children }) {
  const [lang, setLanguage] = useState(() => {
    const saved = window.localStorage.getItem("kisanpool-language");
    return saved && text[saved] ? saved : "en";
  });

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  function setLang(nextLanguage) {
    if (!text[nextLanguage]) return;
    window.localStorage.setItem("kisanpool-language", nextLanguage);
    setLanguage(nextLanguage);
  }

  const phrase = (value) => flowText[value]?.[lang] ?? value;
  const errorText = (value) => lang === "en" || flowText[value] ? phrase(value) : phrase("Please check the details and try again.");

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: text[lang], phrase, errorText }}>
      {children}
    </LanguageContext.Provider>
  );
}