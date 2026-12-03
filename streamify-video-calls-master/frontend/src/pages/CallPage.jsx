import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { useQuery } from "@tanstack/react-query";
import { getStreamToken } from "../lib/api";
import {
  StreamVideo,
  StreamVideoClient,
  StreamCall,
  CallControls,
  SpeakerLayout,
  StreamTheme,
  CallingState,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import toast from "react-hot-toast";
import PageLoader from "../components/PageLoader";

const STREAM_API_KEY = import.meta.env.VITE_STREAM_API_KEY;

const CallPage = () => {
  const { id: callId } = useParams();
  const [client, setClient] = useState(null);
  const [call, setCall] = useState(null);
  const [isConnecting, setIsConnecting] = useState(true);
  const { authUser, isLoading } = useAuthUser();
  const {
    data: tokenData,
    isLoading: isTokenLoading,
    error: tokenError,
  } = useQuery({
    queryKey: ["streamToken"],
    queryFn: getStreamToken,
    enabled: Boolean(authUser),
    retry: 1,
  });

  useEffect(() => {
    let cancelled = false;
    let activeClient;
    let activeCall;

    const connect = async () => {
      if (isLoading || isTokenLoading) return;
      if (!authUser || !callId || !tokenData?.token || !STREAM_API_KEY) {
        setIsConnecting(false);
        if (!STREAM_API_KEY) toast.error("Video calling is not configured yet.");
        else if (tokenError) toast.error("Unable to get a secure call token.");
        return;
      }

      setIsConnecting(true);
      setCall(null);
      setClient(null);
      try {
        activeClient = new StreamVideoClient({
          apiKey: STREAM_API_KEY,
          user: {
            id: authUser._id,
            name: authUser.fullName,
            image: authUser.profilePic,
          },
          token: tokenData.token,
        });
        activeCall = activeClient.call("default", callId);
        await activeCall.join({ create: false });

        if (cancelled) {
          await activeCall.leave();
          await activeClient.disconnectUser();
          return;
        }
        setClient(activeClient);
        setCall(activeCall);
      } catch (error) {
        if (!cancelled) {
          console.error("Could not join video call:", error);
          toast.error("Could not join the call. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) setIsConnecting(false);
      }
    };

    connect();
    return () => {
      cancelled = true;
      if (activeCall) {
        void activeCall.leave().catch(() => undefined);
      }
      if (activeClient) {
        void activeClient.disconnectUser().catch(() => undefined);
      }
    };
  }, [authUser, callId, isLoading, isTokenLoading, tokenData, tokenError]);

  if (isLoading || isTokenLoading || isConnecting) return <PageLoader />;

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-base-300 p-3 sm:p-6">
      {client && call ? (
        <div className="h-[min(calc(100dvh-1.5rem),900px)] w-full max-w-7xl overflow-hidden rounded-2xl sm:h-[min(92dvh,900px)]">
          <StreamVideo client={client}>
            <StreamCall call={call}>
              <CallContent />
            </StreamCall>
          </StreamVideo>
        </div>
      ) : (
        <div className="max-w-md text-center" role="status">
          <p className="font-semibold">Could not join this call.</p>
          <p className="mt-2 text-sm opacity-70">Return to your conversations and try again.</p>
        </div>
      )}
    </main>
  );
};

const CallContent = () => {
  const { useCallCallingState } = useCallStateHooks();
  const callingState = useCallCallingState();
  const navigate = useNavigate();

  useEffect(() => {
    if (callingState === CallingState.LEFT) navigate("/", { replace: true });
  }, [callingState, navigate]);

  return (
    <StreamTheme>
      <SpeakerLayout />
      <CallControls />
    </StreamTheme>
  );
};

export default CallPage;
