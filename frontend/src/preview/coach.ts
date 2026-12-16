import type { Exercise, Section, WorkoutRequest } from "@/lib/types";

/** The DemoCoach's answers, written by `manage.py export_preview`. Strings and exercises are interned. */
export type CoachTables = {
  moves: [name: string, cue: string][];
  exercises: [move: number, section: Section, sets: number | null, reps: string | null, duration: number | null, rest: number | null][];
  titles: string[];
  summaries: string[];
  states: [title: number, exercises: number[]][];
  versions: [state: number, summary: number][];
  grid: { types: string[]; difficulties: string[]; equipment: string[]; focus: string[]; lengths: number[] };
  /** One version per grid cell, in the order types × difficulties × equipment × focus × lengths. */
  generate: number[];
  exact: { request: WorkoutRequest; version: number }[];
  chips: string[];
  /** [type, equipment, state, a version for each chip]. */
  adjust: [type: number, equipment: number, state: number, results: number[]][];
};

export type Draft = { title: string; summary: string; exercises: Exercise[] };

/** Why a rewrite has no precomputed answer: not one of the quick changes, or a version the export never reached. */
export type Miss = "request" | "version";

export type Coach = {
  generate: (request: WorkoutRequest) => Draft;
  adjust: (request: WorkoutRequest, base: Draft, changeRequest: string) => Draft | Miss;
};

const REQUEST_FIELDS = ["length_minutes", "difficulty", "workout_type", "target_area", "equipment", "include", "exclude", "notes"] as const;

const requestKey = (request: WorkoutRequest) => JSON.stringify(REQUEST_FIELDS.map((field) => request[field]));

const exerciseKey = (e: Exercise) =>
  JSON.stringify([e.name, e.cue, e.section, e.sets, e.reps, e.duration_seconds, e.rest_seconds]);

const chipKey = (text: string) => text.trim().replace(/[.!]+$/, "").toLowerCase();

export function createCoach(tables: CoachTables): Coach {
  const { grid } = tables;
  const exerciseIds = new Map(
    tables.exercises.map(([move, section, sets, reps, duration, rest], id) => {
      const [name, cue] = tables.moves[move];
      return [exerciseKey({ name, cue, section, sets, reps, duration_seconds: duration, rest_seconds: rest }), id];
    }),
  );
  const stateIds = new Map(tables.states.map(([title, ids], id) => [`${title}:${ids.join(",")}`, id]));
  const rewrites = new Map(tables.adjust.map(([type, equipment, state, results]) => [`${type}|${equipment}|${state}`, results]));
  const exact = new Map(tables.exact.map(({ request, version }) => [requestKey(request), version]));

  function version(id: number): Draft {
    const [state, summary] = tables.versions[id];
    const [title, ids] = tables.states[state];
    return {
      title: tables.titles[title],
      summary: tables.summaries[summary],
      exercises: ids.map((exercise) => {
        const [move, section, sets, reps, duration, rest] = tables.exercises[exercise];
        const [name, cue] = tables.moves[move];
        return { name, section, sets, reps, duration_seconds: duration, rest_seconds: rest, cue };
      }),
    };
  }

  /** The grid cell nearest the request: the same type, difficulty and kit, a known focus or none, the closest length. */
  function cell(request: WorkoutRequest) {
    const focus = request.target_area.trim().toLowerCase();
    const lengths = grid.lengths.map((length) => Math.abs(length - request.length_minutes));
    const indices = [
      grid.types.indexOf(request.workout_type),
      grid.difficulties.indexOf(request.difficulty),
      grid.equipment.indexOf(request.equipment),
      Math.max(0, grid.focus.findIndex((option) => option.toLowerCase() === focus)),
      lengths.indexOf(Math.min(...lengths)),
    ];
    const sizes = [grid.types, grid.difficulties, grid.equipment, grid.focus, grid.lengths].map((dim) => dim.length);
    return indices.reduce((index, value, dim) => index * sizes[dim] + value, 0);
  }

  return {
    generate: (request) => version(exact.get(requestKey(request)) ?? tables.generate[cell(request)]),

    adjust(request, base, changeRequest) {
      const chip = tables.chips.findIndex((option) => chipKey(option) === chipKey(changeRequest));
      if (chip < 0) return "request";
      const ids = base.exercises.map((exercise) => exerciseIds.get(exerciseKey(exercise)));
      const title = tables.titles.indexOf(base.title);
      const state = ids.includes(undefined) || title < 0 ? undefined : stateIds.get(`${title}:${ids.join(",")}`);
      const key = `${grid.types.indexOf(request.workout_type)}|${grid.equipment.indexOf(request.equipment)}|${state}`;
      const results = state === undefined ? undefined : rewrites.get(key);
      return results ? version(results[chip]) : "version";
    },
  };
}
