import { Outlet, NavLink } from "react-router-dom";
import TopNav from "./components/TopNav";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />
      <main id="main" className="flex-1 container mx-auto px-4 py-4">
        <Outlet />
      </main>
      <footer className="text-sm text-gray-500 p-4 text-center">© {new Date().getFullYear()} LLM Manager</footer>
    </div>
  );
}
