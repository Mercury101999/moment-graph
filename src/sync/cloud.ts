import type { ProjectFile } from "../model/project";
import type { AppState } from "../model/types";

/**
 * Optional cloud sync. Off by default: the local IndexedDB library is the source of truth.
 * A future Supabase (or other) adapter can implement CloudSync and be assigned to `cloudSync`.
 * This build does not create a project, embed keys, or make network calls.
 */
export interface CloudSync {
  readonly enabled: boolean;
  readonly provider: "none" | "supabase";
  /** Fired after a local save. The stock implementation returns without touching the network. */
  onLocalChange(_state: AppState): Promise<void>;
  pull(): Promise<ProjectFile | null>;
}

export const cloudSync: CloudSync = {
  enabled: false,
  provider: "none",
  async onLocalChange() {
    /* Local saves stay on the device. */
  },
  async pull() {
    return null;
  },
};
