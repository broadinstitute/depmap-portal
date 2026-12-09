import { CmsMenu } from "@depmap/types";

// Recursively searches a menu (and its descendants) for a post slug.
export function menuContainsPostSlug(
  menu: CmsMenu,
  postSlug: string | null
): boolean {
  if (!postSlug) {
    return false;
  }

  if (menu.posts.includes(postSlug)) {
    return true;
  }

  return menu.child_menus.some((child: CmsMenu) =>
    menuContainsPostSlug(child, postSlug)
  );
}

// Recursively finds a menu (at any depth) by its slug.
export function findMenuBySlug(
  menus: CmsMenu[],
  slug: string | null
): CmsMenu | undefined {
  if (!slug) {
    return undefined;
  }

  for (let i = 0; i < menus.length; i += 1) {
    if (menus[i].slug === slug) {
      return menus[i];
    }

    const found = findMenuBySlug(menus[i].child_menus, slug);

    if (found) {
      return found;
    }
  }

  return undefined;
}

// True if the menu is the one with this slug or contains it at any depth.
export function menuContainsMenuSlug(
  menu: CmsMenu,
  menuSlug: string | null
): boolean {
  if (!menuSlug) {
    return false;
  }

  return (
    menu.slug === menuSlug ||
    menu.child_menus.some((child: CmsMenu) =>
      menuContainsMenuSlug(child, menuSlug)
    )
  );
}
