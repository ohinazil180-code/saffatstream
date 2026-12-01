import { VideoIcon } from "lucide-react";

function CallButton({ handleVideoCall, isPending = false }) {
  return (
    <div className="p-3 border-b flex items-center justify-end max-w-7xl mx-auto w-full absolute top-0">
      <button
        type="button"
        onClick={handleVideoCall}
        className="btn btn-success btn-sm text-white"
        aria-label="Start video call"
        title="Start video call"
        disabled={isPending}
      >
        {isPending ? <span className="loading loading-spinner loading-xs" aria-hidden="true" /> : <VideoIcon className="size-5" aria-hidden="true" />}
      </button>
    </div>
  );
}

export default CallButton;
