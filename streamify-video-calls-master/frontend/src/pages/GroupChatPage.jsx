import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Channel, ChannelHeader, ChannelList, Chat, MessageComposer, MessageList, Thread, TypingIndicator, useChatContext } from "stream-chat-react";
import { StreamChat } from "stream-chat";
import { AudioLines, MessagesSquare, Plus, ShieldCheck, Video, X } from "lucide-react";
import toast from "react-hot-toast";
import "stream-chat-react/dist/css/index.css";
import { createGroup, createGroupVideoCall, getStreamToken, getUserFriends } from "../lib/api";
import useAuthUser from "../hooks/useAuthUser";
import ChatLoader from "../components/ChatLoader";

const STREAM_API_KEY = import.meta.env.VITE_STREAM_API_KEY;
const groupFilters = (userId) => ({ type: "messaging", members: { $in: [String(userId)] }, member_count: { $gt: 2 } });

const GroupChatPage = () => {
  const [chatClient, setChatClient] = useState(null);
  const [connectionError, setConnectionError] = useState(false);
  const { authUser, isLoading } = useAuthUser();
  const tokenQuery = useQuery({ queryKey: ["streamToken"], queryFn: getStreamToken, enabled: Boolean(authUser), retry: 1 });

  useEffect(() => {
    let cancelled = false;
    let client;
    const initialize = async () => {
      if (isLoading || tokenQuery.isLoading) return;
      if (!authUser || !tokenQuery.data?.token || !STREAM_API_KEY) {
        setConnectionError(true);
        return;
      }
      try {
        client = StreamChat.getInstance(STREAM_API_KEY);
        if (client.userID && client.userID !== String(authUser._id)) await client.disconnectUser();
        if (!client.userID) {
          await client.connectUser({ id: String(authUser._id), name: authUser.fullName, image: authUser.profilePic || "" }, tokenQuery.data.token);
        }
        if (!cancelled) setChatClient(client);
      } catch (error) {
        console.error("Group chat initialization failed:", error);
        if (!cancelled) {
          setConnectionError(true);
          toast.error("Could not connect to group chat. Please try again.");
        }
      }
    };
    void initialize();
    return () => {
      cancelled = true;
      if (client?.userID) void client.disconnectUser().catch(() => undefined);
    };
  }, [authUser, isLoading, tokenQuery.data, tokenQuery.isLoading]);

  if (isLoading || tokenQuery.isLoading) return <ChatLoader />;
  if (connectionError || !chatClient || !authUser) {
    return <main className="grid min-h-[60vh] place-items-center p-6 text-center"><p role="status">Group chat is unavailable. Check your Stream setup and try again.</p></main>;
  }

  return (
    <div className="mx-auto min-h-[calc(100dvh-8rem)] w-full max-w-[1600px] bg-base-100 p-3 sm:p-5 lg:min-h-[calc(100dvh-4rem)] lg:p-6">
      <header className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary"><MessagesSquare className="size-4" /> Community</p>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Group channels</h1>
          <p className="mt-1 text-sm opacity-65">Practice together, share files, and start a group call.</p>
        </div>
      </header>
      <Chat client={chatClient}>
        <GroupChatContent authUser={authUser} />
      </Chat>
    </div>
  );
};

const GroupChatContent = ({ authUser }) => {
  const { client, channel: activeChannel, setActiveChannel } = useChatContext();
  const [createOpen, setCreateOpen] = useState(false);
  const [memberIds, setMemberIds] = useState([]);
  const friendsQuery = useQuery({ queryKey: ["friends"], queryFn: getUserFriends, enabled: createOpen });
  const createMutation = useMutation({
    mutationFn: createGroup,
    onSuccess: async ({ channelId }) => {
      const newChannel = client.channel("messaging", channelId);
      await newChannel.watch();
      setActiveChannel(newChannel);
      setMemberIds([]);
      setCreateOpen(false);
      toast.success("Group channel created");
    },
    onError: (error) => toast.error(error.response?.data?.message || "Could not create the group"),
  });
  const toggleMember = (id) => setMemberIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  return (
    <div className="grid overflow-hidden rounded-3xl md:min-h-[min(72vh,760px)] border border-base-300 bg-base-200/40 shadow-sm md:grid-cols-[280px_minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="flex min-h-52 flex-col border-b border-base-300 bg-base-200/80 md:min-h-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 border-b border-base-300 px-4 py-3">
          <span className="text-sm font-semibold">Your groups</span>
          <button type="button" className="btn btn-primary btn-sm gap-1.5" onClick={() => setCreateOpen(true)}>
            <Plus className="size-4" aria-hidden="true" /> New group
          </button>
        </div>
        <ChannelList
          filters={groupFilters(authUser._id)}
          sort={{ last_message_at: -1 }}
          options={{ limit: 20, state: true, watch: true }}
          setActiveChannelOnMount={false}
          showChannelSearch
        />
        <div className="mt-auto hidden border-t border-base-300 p-4 text-xs leading-5 opacity-60 md:block">
          <p className="flex items-center gap-2 font-medium"><ShieldCheck className="size-4" /> Private to channel members</p>
          <p className="mt-1">Only invited friends can read or join.</p>
        </div>
      </aside>

      <section className="min-h-[480px] bg-base-100 md:min-h-0">
        {activeChannel ? (
          <Channel>
            <div className="flex h-full min-h-[480px] flex-col">
              <GroupCallButton channel={activeChannel} />
              <ChannelHeader />
              <div className="min-h-0 flex-1 overflow-hidden"><MessageList /></div>
              <TypingIndicator />
              <MessageComposer audioRecordingEnabled />
            </div>
            <Thread />
          </Channel>
        ) : (
          <div className="grid h-full min-h-[480px] place-items-center p-8 text-center">
            <div className="max-w-sm">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><MessagesSquare className="size-7" /></span>
              <h2 className="mt-4 text-lg font-semibold">Pick a group to join the conversation</h2>
              <p className="mt-2 text-sm leading-6 opacity-65">Create a channel with your friends for language practice, voice notes, files, and live calls.</p>
              <button type="button" className="btn btn-primary mt-5" onClick={() => setCreateOpen(true)}><Plus className="size-4" /> Create a group</button>
            </div>
          </div>
        )}
      </section>

      {createOpen && (
        <div className="modal modal-open" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false); }}>
          <section className="modal-box max-w-lg rounded-3xl border border-base-300 bg-base-100 p-0" role="dialog" aria-modal="true" aria-labelledby="create-group-title">
            <div className="flex items-start justify-between border-b border-base-300 p-5 sm:p-6">
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Start together</p><h2 id="create-group-title" className="mt-1 text-xl font-semibold">Create a group</h2></div>
              <button type="button" className="btn btn-ghost btn-sm btn-circle" aria-label="Close dialog" onClick={() => setCreateOpen(false)}><X className="size-4" /></button>
            </div>
            <form className="space-y-5 p-5 sm:p-6" onSubmit={(event) => { event.preventDefault(); const name = new FormData(event.currentTarget).get("name"); createMutation.mutate({ name, memberIds }); }}>
              <label className="form-control w-full"><span className="label-text mb-2 text-sm font-medium">Group name</span><input className="input input-bordered w-full" name="name" placeholder="e.g. English practice club" minLength={2} maxLength={60} required /></label>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Invite friends <span className="font-normal opacity-60">({memberIds.length} selected, choose 2–19)</span></legend>
                {friendsQuery.isLoading ? <div className="grid min-h-24 place-items-center"><span className="loading loading-spinner loading-sm" /></div> : friendsQuery.isError ? <p className="text-sm text-error">Could not load your friends. Close and retry.</p> : (friendsQuery.data || []).length === 0 ? <p className="rounded-xl bg-base-200 p-4 text-sm opacity-70">Add friends first to create a private group.</p> : (
                  <div className="max-h-64 space-y-1 overflow-y-auto rounded-2xl border border-base-300 p-2">
                    {friendsQuery.data.map((friend) => (
                      <label key={friend._id} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-base-200">
                        <input className="checkbox checkbox-primary checkbox-sm" type="checkbox" checked={memberIds.includes(friend._id)} onChange={() => toggleMember(friend._id)} />
                        <span className="avatar placeholder"><span className="size-9 rounded-full bg-primary/10 text-sm text-primary">{friend.fullName?.slice(0, 1)?.toUpperCase() || "U"}</span></span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{friend.fullName}</span>
                        <span className="text-xs opacity-55">{friend.nativeLanguage || "Member"}</span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
              <div className="modal-action mt-0">
                <button type="button" className="btn btn-ghost" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={memberIds.length < 2 || memberIds.length > 19 || createMutation.isPending || friendsQuery.isLoading}>
                  {createMutation.isPending ? <span className="loading loading-spinner loading-xs" /> : <Plus className="size-4" />} Create group
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

const GroupCallButton = ({ channel }) => {
  const navigate = useNavigate();
  const [isStarting, setIsStarting] = useState(false);
  const startCall = async () => {
    if (!channel?.id || isStarting) return;
    setIsStarting(true);
    try {
      const { callId } = await createGroupVideoCall(channel.id);
      const callUrl = `${window.location.origin}/call/${encodeURIComponent(callId)}`;
      try {
        await channel.sendMessage({ text: `A group audio and video call is live. Join here: ${callUrl}` });
      } catch {
        toast.error("The call started, but its chat invitation could not be sent.");
      }
      navigate(`/call/${encodeURIComponent(callId)}`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not start the group call");
    } finally {
      setIsStarting(false);
    }
  };

  if (!channel?.data?.custom?.group) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-b border-base-300 bg-primary/[0.04] px-4 py-2.5 sm:px-5">
      <div className="flex min-w-0 items-center gap-2 text-xs opacity-70"><AudioLines className="size-4 shrink-0 text-primary" /><span className="truncate">Group audio and video calling is ready</span></div>
      <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={() => void startCall()} disabled={isStarting}>
        {isStarting ? <span className="loading loading-spinner loading-xs" /> : <Video className="size-4" />} Start call
      </button>
    </div>
  );
};

export default GroupChatPage;
