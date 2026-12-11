import { useCallback, useEffect, useState } from 'react';

type State<T> = { token?: string; data?: T; error: Error | null };

/**
 * Tiny data-loading hook. `key` identifies the request: when it changes, the
 * data is loaded again (for example `product:${id}`).
 */
export function useAsync<T>(key: string, load: () => Promise<T>) {
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<State<T>>({ error: null });
  const token = `${key}#${nonce}`;

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ token, data, error: null }),
      (e) =>
        active &&
        setState((s) => ({ token, data: s.data, error: e instanceof Error ? e : new Error(String(e)) })),
    );
    return () => {
      active = false;
    };
    // `load` is expected to change with `key`; re-running on every render would loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return {
    data: state.data,
    error: state.token === token ? state.error : null,
    loading: state.token !== token,
    reload,
  };
}
