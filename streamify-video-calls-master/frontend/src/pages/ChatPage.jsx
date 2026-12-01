import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { useQuery } from "@tanstack/react-query";
import { createVideoCall, getStreamToken } from "../lib/api";
import {
  Channel,
  ChannelHeader,
  Chat,
  MessageComposer,
  MessageList,
  Thread,
  TypingIndicator,
} from "stream-chat-react";
import "stream-chat-react/dist/css/index.css";
import { StreamChat } from "stream-chat";
import toast from "react-hot-toast";
import ChatLoader from "../components/ChatLoader";
import CallButton from "../components/CallButton";

const STREAM_API_KEY = import.meta.env.VITE_STREAM_API_KEY;

const ChatPage = () => {
  const { id: targetUserId } = useParams();
  const navigate = useNavigate();
  const [chatClient, setChatClient] = useState(null);
  const [channel, setChannel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isCallPending, setIsCallPending] = useState(false);
  const { authUser } = useAuthUser();
  const {
    data: tokenData,
    isLoading: isTokenLoading,
    error: tokenError,
  } = useQuery({
    queryKey: ["streamToken"],
    queryFn: getStreamToken,
    enabled: Boolean(authUser),
  });

  useEffect(() => {
    let cancelled = false;
    let client;

    const initChat = async () => {
      if (isTokenLoading) return;
      if (!authUser || !targetUserId || !tokenData?.token || !STREAM_API_KEY) {
        setLoading(false);
        if (tokenError) toast.error("Unable to get a secure chat token.");
        else if (!STREAM_API_KEY) toast.error("Chat is not configured yet.");
        return;
      }

      setLoading(true);
      try {
        client = StreamChat.getInstance(STREAM_API_KEY);
        if (client.userID && client.userID !== String(authUser._id)) {
          await client.disconnectUser();
        }
        if (!client.userID) {
          await client.connectUser(
            {
              id: String(authUser._id),
              name: authUser.fullName,
              image: authUser.profilePic,
            },
            tokenData.token
          );
        }

        const channelId = [String(authUser._id), targetUserId].sort().join("-");
        const activeChannel = client.channel("messaging", channelId, {
          members: [String(authUser._id), targetUserId],
        });
        await activeChannel.watch();
        if (cancelled) return;

        setChatClient(client);
        setChannel(activeChannel);
      } catch (error) {
        if (!cancelled) {
          console.error("Chat initialization failed:", error);
          toast.error("Could not connect to chat. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initChat();
    return () => {
      cancelled = true;
      if (client?.userID) void client.disconnectUser().catch(() => undefined);
    };
  }, [authUser, isTokenLoading, targetUserId, tokenData, tokenError]);

  const handleVideoCall = async () => {
    if (!channel || isCallPending) return;
    setIsCallPending(true);
    try {
      const { callId } = await createVideoCall(targetUserId);
      const callUrl = `${window.location.origin}/call/${encodeURIComponent(callId)}`;
      await channel.sendMessage({ text: `I started a video call. Join me here: ${callUrl}` });
      toast.success("Call started. Inviting your friend now.");
      navigate(`/call/${encodeURIComponent(callId)}`);
    } catch (error) {
      console.error("Could not start video call:", error);
      toast.error(error.response?.data?.message || "Could not start the call. Please try again.");
    } finally {
      setIsCallPending(false);
    }
  };

  if (loading) return <ChatLoader />;
  if (!chatClient || !channel) {
    return (
      <main className="flex min-h-[50vh] items-center justify-center p-6 text-center">
        <p role="status">Chat could not load. Return to your conversations and retry.</p>
      </main>
    );
  }

  return (
    <div className="h-[calc(100dvh-4rem)] min-h-[32rem]">
      <Chat client={chatClient}>
        <Channel channel={channel}>
          <div className="relative flex h-full w-full flex-col">
            <CallButton handleVideoCall={handleVideoCall} isPending={isCallPending} />
            <ChannelHeader />
            <div className="min-h-0 flex-1">
              <MessageList />
            </div>
            <TypingIndicator />
            <MessageComposer audioRecordingEnabled />
          </div>
          <Thread />
        </Channel>
      </Chat>
    </div>
  );
};

export default ChatPage;
