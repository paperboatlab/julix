import { api, type Values } from "./api.ts";
import type { SeriesEdit } from "../shared/types.ts";
import type { Num } from "../shared/numbers.ts";

export type VariableAccess = {
  value: Values | null;
  set: (value: Num | Num[] | Num[][]) => Promise<unknown>;
  series: (patch: SeriesEdit) => Promise<unknown>;
};

/** `recorded`: one of the series a flow run `name` recorded, which is only read. */
export async function readVariable(name: string, recorded?: string): Promise<VariableAccess> {
  return {
    value: await api.values(name, false, recorded),
    set: (value) => api.setValues(name, value),
    series: (patch) => api.editSeries(name, patch),
  };
}
