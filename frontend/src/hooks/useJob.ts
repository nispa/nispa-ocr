import { useEffect, useRef, useState } from "react";

export type JobStatus = "pending" | "processing" | "done" | "error";

export interface JobState {
  id: string;
  status: JobStatus;
  filename: string;
  pages_total: number;
  pages_done: number;
  error: string | null;
}

export function useJob(jobId: string | null) {
  const [job, setJob] = useState<JobState | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!jobId) return;

    const poll = async () => {
      try {
        const res = await fetch(`/jobs/${jobId}`);
        if (!res.ok) return;
        const data: JobState = await res.json();
        setJob(data);
        if (data.status === "done" || data.status === "error") {
          clearInterval(intervalRef.current!);
        }
      } catch {
        // rete temporaneamente assente, riprova
      }
    };

    poll();
    intervalRef.current = setInterval(poll, 1500);
    return () => clearInterval(intervalRef.current!);
  }, [jobId]);

  return job;
}
