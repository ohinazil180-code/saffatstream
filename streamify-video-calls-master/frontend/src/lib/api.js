import { axiosInstance } from "./axios";

export const signup = async (signupData) => {
  const response = await axiosInstance.post("/auth/signup", signupData);
  return response.data;
};

export const login = async (loginData) => {
  const response = await axiosInstance.post("/auth/login", loginData);
  return response.data;
};
export const logout = async () => {
  const response = await axiosInstance.post("/auth/logout");
  return response.data;
};

export const getAuthUser = async () => {
  try {
    const res = await axiosInstance.get("/auth/me");
    return res.data;
  } catch (error) {
    if (error.response?.status === 401) return null;
    throw error;
  }
};

export const completeOnboarding = async (userData) => {
  const response = await axiosInstance.post("/auth/onboarding", userData);
  return response.data;
};

export async function uploadProfilePicture(file) {
  const response = await axiosInstance.put("/users/profile-picture", file, {
    headers: { "Content-Type": file.type },
  });
  return response.data;
}

export async function getUserFriends() {
  const response = await axiosInstance.get("/users/friends");
  return response.data;
}

export async function getRecommendedUsers() {
  const response = await axiosInstance.get("/users");
  return response.data;
}

export async function getOutgoingFriendReqs() {
  const response = await axiosInstance.get("/users/outgoing-friend-requests");
  return response.data;
}

export async function sendFriendRequest(userId) {
  const response = await axiosInstance.post(`/users/friend-request/${userId}`);
  return response.data;
}

export async function getFriendRequests() {
  const response = await axiosInstance.get("/users/friend-requests");
  return response.data;
}

export async function acceptFriendRequest(requestId) {
  const response = await axiosInstance.put(`/users/friend-request/${requestId}/accept`);
  return response.data;
}

export async function getStreamToken() {
  const response = await axiosInstance.get("/chat/token");
  return response.data;
}

export async function getDirectMessageChannel(friendId) {
  const response = await axiosInstance.post(`/chat/direct/${friendId}`);
  return response.data;
}

export async function createVideoCall(friendId) {
  const response = await axiosInstance.post(`/chat/call/${friendId}`);
  return response.data;
}

export async function getAdminOverview() {
  const response = await axiosInstance.get("/admin/overview");
  return response.data;
}

export async function getAdminUsers({ q = "", page = 1 } = {}) {
  const response = await axiosInstance.get("/admin/users", { params: { q, page } });
  return response.data;
}

export async function setUserSuspension({ userId, suspended }) {
  const response = await axiosInstance.patch(`/admin/users/${userId}/suspension`, { suspended });
  return response.data;
}

export async function createGroup({ name, memberIds }) {
  const response = await axiosInstance.post("/chat/groups", { name, memberIds });
  return response.data;
}

export async function createGroupVideoCall(channelId) {
  const response = await axiosInstance.post("/chat/groups/call", { channelId });
  return response.data;
}
