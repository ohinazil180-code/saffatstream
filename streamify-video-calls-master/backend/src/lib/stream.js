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
