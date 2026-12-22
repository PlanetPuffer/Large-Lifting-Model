import { Outlet, ScrollRestoration } from "react-router-dom";

/** New pages open at the top; Back and Forward return to where you were. */
export function Root() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
    </>
  );
}
