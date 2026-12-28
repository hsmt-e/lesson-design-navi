import { LessonEditPage } from "./features/lessons/LessonEditPage";
import { LessonListPage } from "./features/lessons/LessonListPage";
import { LessonNewPage } from "./features/lessons/LessonNewPage";
import { ProtectedRoute } from "./features/auth/ProtectedRoute";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { redirect, type RouteObject } from "react-router";
import App from "./App.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { PlaceholderPage } from "./pages/PlaceholderPage.tsx";

const page = (path: string, title: string): RouteObject => ({
  path,
  element: <PlaceholderPage title={title} />,
});

// ログインしていない人を止める仕組みは、3-5 で足す
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <App />,
    hydrateFallbackElement: <></>,
    children: [
      { index: true, loader: () => redirect("/lessons") },
      { path: "login", element: <LoginPage /> },
      { path: "register", element: <RegisterPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "lessons", element: <LessonListPage /> },
          { path: "lessons/new", element: <LessonNewPage /> },
          { path: "lessons/:id", element: <LessonEditPage /> },
          page("lessons/:id/print", "プリントの印刷"),
          page("lessons/:id/board", "板書計画"),
          page("settings", "設定"),
        ],
      },

      page("terms", "利用条件"),
      page("about", "このアプリについて"),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
