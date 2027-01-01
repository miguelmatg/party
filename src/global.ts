/* Chrome antes del 71 no tiene globalThis, y la sala lo usa. Se importa lo primero. */
if (typeof globalThis === 'undefined') (window as any).globalThis = window;
export {};
