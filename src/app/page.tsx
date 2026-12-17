"use client";

import { lazy, Suspense, useSyncExternalStore, type ComponentType, type LazyExoticComponent } from "react";
import { currentLook, type Look } from "@/lib/look";

/** Stáhne se jen zvolená verze, ostatní appku nezdržují. */
const APPS: Record<Look, LazyExoticComponent<ComponentType>> = {
  klasik: lazy(() => import("@/looks/klasik/app")),
  samolepky: lazy(() => import("@/looks/samolepky/app")),
  regal: lazy(() => import("@/looks/regal/app")),
};
const never = () => () => undefined;

export default function Home() {
  const look = useSyncExternalStore(never, currentLook, () => undefined);
  if (!look) return null;
  const App = APPS[look];
  return <Suspense fallback={null}><App /></Suspense>;
}