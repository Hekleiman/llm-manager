import { createBrowserRouter } from "react-router-dom";
import App from "./App";
import Home from "./pages/Home";
import Editor from "./pages/Editor";
import Models from "./pages/Models";
import Settings from "./pages/Settings";
import AuthPage from "./pages/Auth";

export default createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      { index: true, element: <Home /> },
      { path: "editor", element: <Editor /> },
      { path: "models", element: <Models /> },
      { path: "settings", element: <Settings /> },
      { path: "auth", element: <AuthPage /> }
    ]
  }
]);
