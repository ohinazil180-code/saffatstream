import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Ban, Check, ChevronLeft, ChevronRight, Search, ShieldCheck, Users } from "lucide-react";
import toast from "react-hot-toast";
import { getAdminOverview, getAdminUsers, setUserSuspension } from "../lib/api";

const formatDate = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));

const AdminPage = () => {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const overviewQuery = useQuery({ queryKey: ["adminOverview"], queryFn: getAdminOverview });
  const usersQuery = useQuery({
    queryKey: ["adminUsers", search, page],
    queryFn: () => getAdminUsers({ q: search, page }),
    placeholderData: (previous) => previous,
  });
  const suspensionMutation = useMutation({
    mutationFn: setUserSuspension,
    onSuccess: async (_result, variables) => {
      toast.success(variables.suspended ? "Account suspended" : "Account restored");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["adminUsers"] }),
        queryClient.invalidateQueries({ queryKey: ["adminOverview"] }),
      ]);
    },
    onError: (error) => toast.error(error.response?.data?.message || "Could not update this account"),
  });

  const overview = overviewQuery.data;
  const users = usersQuery.data?.users || [];
  const pageCount = Math.max(1, Math.ceil((usersQuery.data?.total || 0) / (usersQuery.data?.pageSize || 20)));

  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 border-b border-base-300 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <ShieldCheck className="size-4" aria-hidden="true" /> Private workspace
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Admin console</h1>
          <p className="mt-2 max-w-xl text-sm opacity-70">Monitor membership and manage account access.</p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-success/20 bg-success/10 px-3 py-1.5 text-xs font-medium text-success">
          <span className="size-2 rounded-full bg-success" /> Admin access active
        </span>
      </header>

      {overviewQuery.isError && (
        <div className="alert alert-error" role="alert">{overviewQuery.error?.response?.data?.message || "Could not load admin overview."}</div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Account overview">
        <StatCard label="Total members" value={overview?.totalUsers} icon={<Users className="size-5" aria-hidden="true" />} loading={overviewQuery.isLoading} />
        <StatCard label="Profiles completed" value={overview?.onboardedUsers} icon={<Activity className="size-5" aria-hidden="true" />} loading={overviewQuery.isLoading} />
        <StatCard label="Suspended accounts" value={overview?.suspendedUsers} icon={<Ban className="size-5" aria-hidden="true" />} loading={overviewQuery.isLoading} />
      </section>

      <section className="overflow-hidden rounded-3xl border border-base-300 bg-base-200/70 shadow-sm">
        <div className="flex flex-col gap-4 border-b border-base-300 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="text-lg font-semibold">Member access</h2>
            <p className="mt-1 text-sm opacity-65">Search accounts and suspend or restore access.</p>
          </div>
          <label className="input input-bordered flex w-full items-center gap-2 sm:max-w-xs" aria-label="Search members">
            <Search className="size-4 opacity-60" aria-hidden="true" />
            <input
              type="search"
              className="grow"
              placeholder="Name or email"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            />
          </label>
        </div>

        {usersQuery.isError ? (
          <div className="p-8 text-center text-sm text-error" role="alert">{usersQuery.error?.response?.data?.message || "Could not load members."}</div>
        ) : usersQuery.isLoading ? (
          <div className="grid min-h-48 place-items-center" role="status"><span className="loading loading-spinner loading-md" /><span className="sr-only">Loading members</span></div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm opacity-65">No matching members.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-zebra">
              <thead><tr><th>Member</th><th>Joined</th><th>Status</th><th><span className="sr-only">Account action</span></th></tr></thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user._id}>
                    <td className="min-w-64">
                      <div className="flex items-center gap-3">
                        <div className="avatar placeholder">
                          <div className="size-10 rounded-full bg-primary/10 text-primary"><span>{user.fullName?.slice(0, 1)?.toUpperCase() || "U"}</span></div>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{user.fullName}</p>
                          <p className="truncate text-xs opacity-65">{user.email}</p>
                        </div>
                        {user.isAdmin && <span className="badge badge-primary badge-sm">Admin</span>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-sm opacity-75">{formatDate(user.createdAt)}</td>
                    <td>
                      <span className={`badge ${user.isSuspended ? "badge-error badge-outline" : "badge-success badge-outline"}`}>
                        {user.isSuspended ? "Suspended" : "Active"}
                      </span>
                    </td>
                    <td className="text-right">
                      {!user.isAdmin && (
                        <button
                          type="button"
                          className={`btn btn-sm ${user.isSuspended ? "btn-outline btn-success" : "btn-ghost text-error"}`}
                          disabled={suspensionMutation.isPending}
                          onClick={() => suspensionMutation.mutate({ userId: user._id, suspended: !user.isSuspended })}
                          aria-label={`${user.isSuspended ? "Restore" : "Suspend"} ${user.fullName}`}
                        >
                          {user.isSuspended ? <Check className="size-4" /> : <Ban className="size-4" />}
                          {user.isSuspended ? "Restore" : "Suspend"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <footer className="flex items-center justify-between border-t border-base-300 px-5 py-4 text-sm sm:px-6">
          <span className="opacity-65">{usersQuery.data?.total || 0} members</span>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft className="size-4" /></button>
            <span className="tabular-nums">{page} / {pageCount}</span>
            <button type="button" className="btn btn-ghost btn-sm" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}><ChevronRight className="size-4" /></button>
          </div>
        </footer>
      </section>
    </main>
  );
};

const StatCard = ({ label, value, icon, loading }) => (
  <article className="rounded-3xl border border-base-300 bg-base-200/70 p-5 shadow-sm sm:p-6">
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm opacity-65">{label}</p>
        {loading ? <span className="loading loading-dots loading-sm mt-3 block" aria-label="Loading" /> : <p className="mt-3 text-3xl font-semibold tabular-nums">{value ?? 0}</p>}
      </div>
      <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">{icon}</span>
    </div>
  </article>
);

export default AdminPage;
