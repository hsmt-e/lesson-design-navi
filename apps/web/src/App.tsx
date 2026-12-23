import { Outlet } from "react-router";

/** すべての画面に共通の枠 */
export default function App() {
  return (
    <>
      <h1>授業デザインナビ</h1>
      <Outlet />
    </>
  );
}
