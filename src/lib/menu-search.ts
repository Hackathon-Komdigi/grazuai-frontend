import { navigationGroups } from "./grazu-navigation";
import { canAccessRealRoute, requiredPermissionsForRoute } from "./real-access";
import type { GrazuSession } from "./grazu-api";
import { sharedText } from "./shared-i18n";
import type { LanguageSetting } from "./user-settings";

const menuSearchRegistry = navigationGroups.flatMap((group) =>
  group.items.map((item) => ({
    ...item,
    keywords: [item.title, item.description, group.label, ...item.path.split("/").filter(Boolean)],
    requiredPermissions: requiredPermissionsForRoute(item.path),
  })),
);

export function searchMenus(
  session: GrazuSession | undefined,
  query: string,
  language: LanguageSetting = "id",
) {
  const terms = query.trim().toLocaleLowerCase("id-ID").split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return menuSearchRegistry
    .filter(
      (item) =>
        canAccessRealRoute(session, item.path) &&
        terms.every((term) =>
          item.keywords.some((keyword) =>
            [keyword, sharedText(language, keyword)].some((value) =>
              value.toLocaleLowerCase().includes(term),
            ),
          ),
        ),
    )
    .map((item) => ({
      ...item,
      title: sharedText(language, item.title),
      description: sharedText(language, item.description),
    }));
}
