"use client";

import { useEffect } from "react";
import { useV4 } from "@/lib/v4/store";

/**
 * Declares the target dot formation for the mounted route.
 * Keeps the persistent particle stage synced even without ScrollTrigger pairs.
 */
export function useFormation(id: string) {
  useEffect(() => {
    useV4.getState().setRouteFormation(id);
    return () => {
      if (useV4.getState().routeFormation === id) {
        useV4.getState().setRouteFormation(null);
      }
    };
  }, [id]);
}

export function RouteFormation({ id }: { id: string }) {
  useFormation(id);
  return null;
}
