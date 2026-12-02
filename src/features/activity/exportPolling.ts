import type { ActivityApi } from "./api";

export interface ExportJob {
  exportId: number;
  status: "PENDING" | "PROCESSING" | "DONE" | "FAILED" | "CANCELED";
  format?: "PDF" | "DOCX";
  document?: { fileName: string; downloadUrl: string } | null;
  attachments?: {
    attachmentId: number;
    originalName: string;
    contentType: string;
    downloadUrl: string;
  }[];
  failReason?: string | null;
}
// One request at a time; abort also prevents a late response from updating the UI.
export function pollExport(
  api: Pick<ActivityApi, "request">,
  exportId: number,
  onResult: (job: ExportJob) => void,
  onError: (error: unknown) => void,
) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  async function poll() {
    try {
      const result = await api.request<ExportJob>(`/api/exports/${exportId}`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      onResult(result);
      if (result.status === "PENDING" || result.status === "PROCESSING")
        timer = setTimeout(() => void poll(), 1500);
    } catch (error) {
      if (!controller.signal.aborted) onError(error);
    }
  }
  void poll();
  return () => {
    controller.abort();
    clearTimeout(timer);
  };
}
