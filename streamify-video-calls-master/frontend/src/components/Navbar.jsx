import { Link } from "react-router";
import useAuthUser from "../hooks/useAuthUser";
import { BellIcon, LogOutIcon, MessagesSquare, ShieldCheck, ShipWheelIcon } from "lucide-react";
import ThemeSelector from "./ThemeSelector";
import useLogout from "../hooks/useLogout";

const desktopOnlyIconLink = "hidden lg:inline-flex btn btn-ghost btn-circle";

const Navbar = ({ showSidebar = false }) => {
  const { authUser } = useAuthUser();
  const { logoutMutation } = useLogout();

  return (
    <nav className="sticky top-0 z-30 flex h-16 items-center border-b border-base-300 bg-base-200">
      <div className="flex w-full items-center gap-2 px-3 sm:px-6 lg:px-8">
        <Link
          to="/"
          aria-label="Streamify home"
          className={`flex min-w-0 items-center gap-2 ${showSidebar ? "lg:hidden" : ""}`}
        >
          <ShipWheelIcon className="size-8 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate bg-gradient-to-r from-primary to-secondary bg-clip-text font-mono text-2xl font-bold tracking-wider text-transparent">
            Streamify
          </span>
        </Link>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link to="/groups" className={desktopOnlyIconLink} aria-label="Group channels" title="Group channels">
            <MessagesSquare className="size-5 text-base-content opacity-70" aria-hidden="true" />
          </Link>
          {authUser?.isAdmin && (
            <Link to="/admin" className={desktopOnlyIconLink} aria-label="Admin console" title="Admin console">
              <ShieldCheck className="size-5 text-base-content opacity-70" aria-hidden="true" />
            </Link>
          )}
          <Link to="/notifications" className={desktopOnlyIconLink} aria-label="Notifications" title="Notifications">
            <BellIcon className="size-5 text-base-content opacity-70" aria-hidden="true" />
          </Link>

          <ThemeSelector />

          <div className="avatar">
            <div className="w-8 rounded-full sm:w-9">
              <img src={authUser?.profilePic} alt="Your profile picture" />
            </div>
          </div>

          <button type="button" className="btn btn-ghost btn-circle" onClick={logoutMutation} aria-label="Log out" title="Log out">
            <LogOutIcon className="size-5 text-base-content opacity-70" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
};
export default Navbar;
