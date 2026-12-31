import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Unmount whatever a test rendered, and clear what it left in the browser stores.
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
