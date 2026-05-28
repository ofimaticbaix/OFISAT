import { useEffect, useState } from 'react';

/**
 * Devuelve un valor "rebotado" — sólo se actualiza cuando han pasado
 * `delay` ms sin nuevos cambios. Útil para inputs de búsqueda.
 */
export const useDebouncedValue = <T,>(value: T, delay = 300): T => {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(handle);
  }, [value, delay]);

  return debounced;
};
