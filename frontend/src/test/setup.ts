import '@testing-library/jest-dom';
import { vi } from 'vitest';

vi.stubEnv('VITE_SUPABASE_URL', '');
vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');

// jsdom intentionally omits layout scrolling. Defining it here keeps
// navigation behavior testable without noisy "not implemented" warnings.
Object.defineProperty(window, 'scrollTo', { value: () => {}, writable: true });
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  value: () => null,
  writable: true,
});
