import { Link, useLocation } from "react-router";
import { BellIcon, HomeIcon, MessagesSquare, ShieldCheck } from "lucide-react";
import useAuthUser from "../hooks/useAuthUser";

const MobileBottomNav = () => {
  const { authUser } = useAuthUser();
  const { pathname } = useLocation();

  const items = [
    { to: "/", label: "Home", icon: HomeIcon, isActive: pathname === "/" },
    { to: "/groups", label: "Groups", icon: MessagesSquare, isActive: pathname.startsWith("/groups") },
    { to: "/notifications", label: "Alerts", icon: BellIcon, isActive: pathname.startsWith("/notifications") },
    ...(authUser?.isAdmin
      ? [{ to: "/admin", label: "Admin", icon: ShieldCheck, isActive: pathname.startsWith("/admin") }]
      : []),
  ];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-base-300 bg-base-200/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid grid-flow-col auto-cols-fr">
        {items.map(({ to, label, icon: Icon, isActive }) => (
          <li key={to}>
            <Link
              to={to}
              aria-current={isActive ? "page" : undefined}
              className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                isActive ? "text-primary" : "text-base-content/70 hover:text-base-content"
              }`}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};
export default MobileBottomNav;
