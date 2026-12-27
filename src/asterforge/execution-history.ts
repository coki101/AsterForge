import { randomUUID } from "#/utils/random-uuid";
import { updateWorkspace, usePersistentState } from "./use-persistent-state";
export type ExecutionRecord = {
  id: string;
  kind: "agent" | "workflow";
  resourceId: string;
  name: string;
  startedAt: string;
  status:
    | "Running"
    | "Completed"
    | "Failed"
    | "Cancelled"
    | "Session started"
    | "Interrupted";
  finishedAt?: string;
  session?: string;
  backendId?: string;
  result?: string;
  error?: string;
  input?: string;
  events?: {
    node: string;
    status: string;
    at: string;
    duration?: number;
    session?: string;
    backendId?: string;
  }[];
};
const KEY = "asterforge:executions";
export function useExecutions() {
  return usePersistentState<ExecutionRecord[]>(KEY, []);
}
export function createExecution(
  kind: ExecutionRecord["kind"],
  resourceId: string,
  name: string,
  input?: string,
) {
  const record: ExecutionRecord = {
    id: randomUUID(),
    kind,
    resourceId,
    name,
    startedAt: new Date().toISOString(),
    status: "Running",
    input: input?.slice(0, 32000),
    events: [],
  };
  return updateWorkspace<ExecutionRecord[]>(KEY, [], (p) => {
    if (p.length >= 500)
      throw new Error(
        "Execution history limit reached; export and archive before starting new runs.",
      );
    return [record, ...p];
  }).then(() => record);
}
export function updateExecution(id: string, patch: Partial<ExecutionRecord>) {
  return updateWorkspace<ExecutionRecord[]>(KEY, [], (p) =>
    p.map((x) => (x.id === id ? { ...x, ...patch } : x)),
  );
}

export function recordExecutionEvent(
  id: string,
  event: NonNullable<ExecutionRecord["events"]>[number],
) {
  return updateWorkspace<ExecutionRecord[]>(KEY, [], (p) =>
    p.map((x) =>
      x.id === id
        ? { ...x, events: [...(x.events ?? []), event].slice(0, 200) }
        : x,
    ),
  );
}
