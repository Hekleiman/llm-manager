import { useQuery } from "@tanstack/react-query";
import { getHealth, getHardware } from "../lib/api";

export default function Home() {
  const health = useQuery({ queryKey: ["health"], queryFn: getHealth, refetchInterval: 5000 });
  const hw = useQuery({ queryKey: ["hardware"], queryFn: getHardware, staleTime: 60_000 });

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-xl font-semibold">System Health</h1>
        <pre className="bg-gray-100 p-3 rounded overflow-x-auto text-sm">
          {JSON.stringify(health.data ?? {}, null, 2)}
        </pre>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Hardware</h2>
        <pre className="bg-gray-100 p-3 rounded overflow-x-auto text-sm">
          {JSON.stringify(hw.data ?? {}, null, 2)}
        </pre>
      </section>
    </div>
  );
}
