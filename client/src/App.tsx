import { Caller } from "./components/Caller";
import { Desk } from "./components/Desk";
import { Watch } from "./components/Watch";

export function App() {
  const path = window.location.pathname;
  if (path.startsWith("/desk")) return <Desk />;
  if (path.startsWith("/live/")) return <Watch swarmId={decodeURIComponent(path.split("/")[2] ?? "")} />;
  return <Caller />;
}
