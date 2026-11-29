import { useEffect, useState } from "react";
import { GraphScreen } from "./ui/GraphScreen";
import { HomeScreen } from "./ui/HomeScreen";
import { useLibrary } from "./state/library";
import { hearth, themeById, themeStyle } from "./theme/themes";

export function App() {
  const library = useLibrary();
  const hash = useHash();
  const id = /^#\/g\/(.+)$/.exec(hash)?.[1];
  const graph = id ? library.graphs.find((item) => item.id === decodeURIComponent(id)) : undefined;
  const theme = graph ? themeById(graph.themeId) : hearth;

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme.bg);
    document.body.style.background = theme.bg;
  }, [theme]);

  if (!library.ready) {
    return (
      <div className="boot" style={themeStyle(hearth)} data-mode="dark">
        <svg viewBox="0 0 32 32" className="brand-star" aria-hidden="true">
          <path fill="currentColor" d="M16 3.2 19.2 12.4 28.8 12.6 21.2 18.4 23.9 27.6 16 22.2 8.1 27.6 10.8 18.4 3.2 12.6 12.8 12.4Z" />
        </svg>
        <p>Moment Graph</p>
      </div>
    );
  }

  return (
    <div className="app" data-testid="app-ready" data-mode={theme.mode} data-theme={theme.id} style={themeStyle(theme)}>
      {graph ? <GraphScreen id={graph.id} /> : <HomeScreen />}
    </div>
  );
}

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return hash;
}
