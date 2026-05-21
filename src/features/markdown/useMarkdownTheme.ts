import { useEffect, useState } from "react";

function readTheme() {
  if (typeof document === "undefined") return "light" as const;
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" as const : "light" as const;
}

export function useMarkdownTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => readTheme());

  useEffect(() => {
    if (typeof document === "undefined") return;

    const observer = new MutationObserver(() => {
      setTheme(readTheme());
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => observer.disconnect();
  }, []);

  return theme;
}
