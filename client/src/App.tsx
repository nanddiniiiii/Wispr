import { Caller } from "./components/Caller";
import { Desk } from "./components/Desk";

export function App() {
  const path = window.location.pathname;
  if (path.startsWith("/desk")) return <Desk initialId={path.split("/")[2]} />;
  return <Caller />;
}
