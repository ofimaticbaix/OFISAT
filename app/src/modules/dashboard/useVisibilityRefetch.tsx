import { useEffect, useRef } from 'react';

/**
 * Re-ejecuta `onRefetch` de forma silenciosa cuando la pestaña vuelve a
 * estar visible y han pasado al menos `thresholdMs` desde el último refetch.
 *
 * No dispara estados de loading: el consumidor puede usar este hook para
 * actualizar datos en background sin parpadeos en la UI.
 */
export const useVisibilityRefetch = (
  onRefetch: () => void | Promise<void>,
  thresholdMs = 5 * 60 * 1000,
) => {
  const lastRunRef = useRef<number>(Date.now());
  const cbRef = useRef(onRefetch);
  cbRef.current = onRefetch;

  useEffect(() => {
    const handler = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRunRef.current < thresholdMs) return;
      lastRunRef.current = now;
      void cbRef.current();
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, [thresholdMs]);

  return {
    markFetched: () => {
      lastRunRef.current = Date.now();
    },
  };
};
