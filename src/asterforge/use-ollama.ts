import { useQuery } from "@tanstack/react-query";
import { discoverOllama } from "./ollama";

/** One shared catalogue and connection state for Chat, Builder, Flows and Infrastructure. */
export function useOllama() {
  const query = useQuery({
    queryKey: ["asterforge-ollama-catalogue"],
    queryFn: ({ signal }) => discoverOllama(signal),
    retry: false,
    refetchInterval: 30000,
    staleTime: 10000,
    meta: { disableToast: true },
  });
  const error = query.error?.message ?? "";
  const status = query.isError
    ? /unavailable|disabled|authenticated/i.test(error)
      ? "Disconnected"
      : "Error"
    : query.isSuccess
      ? "Connected"
      : query.isFetching
        ? "Connecting"
        : "Unknown";
  return {
    data: query.isSuccess ? query.data : null,
    status,
    error,
    refresh: async () => {
      await query.refetch();
    },
  };
}
