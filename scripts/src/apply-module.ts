// Applies a module to a project: its own lines and files, then one layer per
// chosen option (ADR 0009). Options that aren't chosen are taken out, so running
// it again with other choices switches cleanly.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { type ApplyResult, applyLayer, type Layer, MergeError, removeLayer, type Vars } from "./merge.ts";
import type { Module } from "./module.ts";

export interface ModuleResult extends ApplyResult {
  /** Layer ids in the order applied, e.g. `stack-android`, `stack-android/koin`. */
  layers: string[];
  removed: string[];
  /** Files of a dropped option that the developer had changed, so they were left. */
  kept: string[];
}

export function applyModule(projectDir: string, moduleDir: string, module: Module, choices: Record<string, string>, vars: Vars): ModuleResult {
  for (const id of Object.keys(choices)) {
    if (!module.capabilities.some((c) => c.id === id)) {
      throw new MergeError(`choice "${id}" is not a capability of ${module.name}. Fix: use one of ${module.capabilities.map((c) => c.id).join(", ")}.`);
    }
  }
  const chosen: Layer[] = [];
  const dropped: Layer[] = [];
  for (const capability of module.capabilities) {
    const options = capability.options.map((o) => o.id);
    const choice = choices[capability.id];
    if (choice === undefined || !options.includes(choice)) {
      throw new MergeError(`${module.name}: "${capability.id}" has ${choice === undefined ? "no answer" : `no option "${choice}"`}. Fix: choose one of ${options.join(", ")}.`);
    }
    for (const id of options) {
      const layer = { sourceDir: join(moduleDir, "options", id), block: `${module.name}/${id}` };
      if (existsSync(layer.sourceDir)) (id === choice ? chosen : dropped).push(layer);
    }
  }

  const result: ModuleResult = { written: [], conflicts: [], layers: [], removed: [], kept: [] };
  for (const layer of dropped) {
    const { removed, kept } = removeLayer(projectDir, layer, vars);
    result.removed.push(...removed);
    result.kept.push(...kept);
  }
  for (const layer of [{ sourceDir: moduleDir, block: module.name }, ...chosen]) {
    const { written, conflicts } = applyLayer(projectDir, layer, vars);
    result.written.push(...written.filter((f) => !result.written.includes(f)));
    result.conflicts.push(...conflicts);
    result.layers.push(layer.block);
  }
  return result;
}
