import { useMemo } from "react";
import { ReleaseVersion } from "@depmap/types";

export function useReleaseVersion(versions: ReleaseVersion[]) {
  // De-duplicate by version name, keeping the original order. The first
  // entry is treated as the latest version of this release.
  const uniqueVersions = useMemo(() => {
    const seen = new Set<string>();
    return versions.filter((version) => {
      if (seen.has(version.version_name)) {
        return false;
      }
      seen.add(version.version_name);
      return true;
    });
  }, [versions]);

  const latestVersion = uniqueVersions[0] ?? null;

  const formattedDate = latestVersion?.version_date
    ? new Date(latestVersion.version_date).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  return {
    uniqueVersions,
    latestVersion,
    formattedDate,
  };
}
