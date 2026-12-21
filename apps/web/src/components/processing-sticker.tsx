import type { TaskStatus } from "../lib/api";

const stickerByStatus: Record<TaskStatus, string> = {
  queued: "sticker-receive",
  running: "sticker-chunk",
  waiting_for_tool: "sticker-search",
  retrying: "sticker-think",
  completed: "sticker-answer",
  failed: "sticker-think",
};

interface ProcessingStickerProps {
  status: TaskStatus;
}

export default function ProcessingSticker({ status }: ProcessingStickerProps) {
  const isTerminal = status === "completed" || status === "failed";

  return (
    <div className={`processing-sticker ${stickerByStatus[status]}`} aria-hidden="true">
      <div className="processing-sticker-image" />
      {!isTerminal ? <span className="processing-sticker-dot" /> : null}
    </div>
  );
}
