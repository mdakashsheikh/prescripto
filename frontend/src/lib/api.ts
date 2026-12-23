"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** Calls the API from the browser. `body` is sent as JSON unless it is a form. */
export async function api<T = unknown>(
  path: string,
  { method = "GET", body }: { method?: string; body?: unknown } = {},
): Promise<T> {
  const json =
    body === undefined || body instanceof FormData
      ? undefined
      : JSON.stringify(body);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: json ? { "Content-Type": "application/json" } : undefined,
      body: body instanceof FormData ? body : json,
    });
  } catch {
    throw new ApiError("Could not reach the server", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // Validation errors come as a list
    const message = [data?.message].flat()[0];
    throw new ApiError(message ?? "Something went wrong", res.status);
  }
  return data as T;
}

export const showError = (error: unknown) =>
  toast.error(error instanceof Error ? error.message : "Something went wrong");

/** Loads `path` and keeps showing the previous data while reloading. */
export function useApi<T>(path: string) {
  const [data, setLoaded] = useState<T>();
  const [error, setError] = useState<ApiError>();
  const [version, setVersion] = useState(0);

  const setData = useCallback((value: T) => {
    setLoaded(value);
    setError(undefined);
  }, []);

  useEffect(() => {
    let current = true;
    api<T>(path)
      .then((result) => {
        if (!current) return;
        setData(result);
      })
      .catch((reason: ApiError) => {
        if (current) setError(reason);
      });
    return () => {
      current = false;
    };
  }, [path, version, setData]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload, setData };
}
