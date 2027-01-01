/**
 * Dashboard navigation.
 *
 * `phase` marks sections whose editing UI has not been built yet. The nav
 * renders those as reachable but visibly pending, rather than pretending they
 * work or hiding them until they exist.
 */
export interface AdminNavItem {
  label: string;
  href: string;
  /** Phase that delivers this section's functionality, when still pending. */
  phase?: number;
}

export const adminNavItems: AdminNavItem[] = [
  { label: "Overview", href: "/admin" },
  { label: "Projects", href: "/admin/projects" },
  { label: "Blogs", href: "/admin/blogs" },
  { label: "Components", href: "/admin/components" },
  { label: "Profile", href: "/admin/profile" },
  { label: "Social Links", href: "/admin/social-links" },
  { label: "Integrations", href: "/admin/integrations" },
  { label: "Settings", href: "/admin/settings" },
];
