import { randomUUID } from "node:crypto";
import { StreamClient } from "@stream-io/node-sdk";

let streamClient;
const getStreamClient = () => {
  const apiKey = process.env.STREAM_API_KEY;
  const apiSecret = process.env.STREAM_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("Stream credentials are not configured");
  streamClient ||= new StreamClient(apiKey, apiSecret);
  return streamClient;
};

export const upsertStreamUser = async (userData) => {
  await getStreamClient().upsertUsers([userData]);
  return userData;
};

export const generateStreamToken = (userId) => {
  if (!userId) throw new Error("A user ID is required to issue a Stream token");
  return getStreamClient().generateUserToken({
    user_id: String(userId),
    validity_in_seconds: 24 * 60 * 60,
  });
};

export const createVideoCall = async (creator, peer) => {
  const members = [
    { id: String(creator._id), name: creator.fullName, image: creator.profilePic || "" },
    { id: String(peer._id), name: peer.fullName, image: peer.profilePic || "" },
  ].sort((left, right) => left.id.localeCompare(right.id));
  await getStreamClient().upsertUsers(members.map(({ id, name, image }) => ({ id, name, image })));

  const callId = members.map(({ id }) => id).join("-");
  const call = getStreamClient().video.call("default", callId);
  await call.getOrCreate({
    data: {
      created_by_id: String(creator._id),
      members: members.map(({ id }) => ({ user_id: id })),
    },
  });
  return callId;
};

export const createDirectMessageChannel = async (creator, peer) => {
  const members = [creator, peer]
    .map((user) => ({
      id: String(user._id),
      name: user.fullName,
      image: user.profilePic || "",
    }))
    .sort((left, right) => left.id.localeCompare(right.id));
  await getStreamClient().upsertUsers(members.map(({ id, name, image }) => ({ id, name, image })));

  const channelId = members.map(({ id }) => id).join("-");
  const channel = getStreamClient().chat.channel("messaging", channelId);
  await channel.getOrCreate({
    data: {
      created_by_id: String(creator._id),
      members: members.map(({ id }) => ({ user_id: id })),
    },
  });
  return channelId;
};

export const createGroupChannel = async ({ creator, members, name }) => {
  const allMembers = [creator, ...members];
  const streamUsers = allMembers.map((user) => ({
    id: String(user._id),
    name: user.fullName,
    image: user.profilePic || "",
  }));
  await getStreamClient().upsertUsers(streamUsers);

  const channelId = randomUUID();
  const channel = getStreamClient().chat.channel("messaging", channelId);
  await channel.getOrCreate({
    data: {
      created_by_id: String(creator._id),
      members: streamUsers.map(({ id }) => ({ user_id: id })),
      custom: { name, group: true },
    },
  });
  return channelId;
};

export const createGroupVideoCall = async ({ userId, channelId }) => {
  const streamChannel = getStreamClient().chat.channel("messaging", channelId);
  const response = await streamChannel.get();
  const group = response.channel || response;
  const members = (group.members || response.members || [])
    .map((member) => String(member.user_id || member.user?.id || ""))
    .filter(Boolean);

  if (!group.custom?.group || !members.includes(String(userId))) {
    const error = new Error("You are not a member of this group");
    error.status = 403;
    throw error;
  }
  if (members.length < 3) {
    const error = new Error("Group calls require at least three members");
    error.status = 400;
    throw error;
  }

  const callId = randomUUID();
  const call = getStreamClient().video.call("default", callId);
  await call.getOrCreate({
    ring: true,
    data: {
      created_by_id: String(userId),
      members: [...new Set(members)].map((id) => ({ user_id: id })),
    },
  });
  return callId;
};
