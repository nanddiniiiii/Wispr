import { useSyncExternalStore } from "react";
import { controller } from "./controller";

export function useController() {
  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  return { state, c: controller };
}
