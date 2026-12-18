import { useCallback, useEffect, useRef, useState } from "react";
import { ReleaseVersion } from "@depmap/types";
import { DateRangePreset } from "./useReleaseVersions";

const PARAM_RELEASE = "release";
const PARAM_VERSION = "version";
const PARAM_FILE_NAME = "filename";
const PARAM_TAG = "tag";
const PARAM_DATE_RANGE = "dateRange";

// Only remove obsolete legacy params; `filename` is kept for deep-linking to files
const LEGACY_PARAMS = ["releasename", "file"] as const;

interface UrlTarget {
  release: string;
  version: string;
  file?: string;
}

const getVersionIdentifier = (v: ReleaseVersion): string =>
  String(v.version_name);

function readUrlState() {
  const params = new URLSearchParams(window.location.search);
  return {
    release: (
      params.get(PARAM_RELEASE) ??
      params.get("releasename") ??
      ""
    ).trim(),
    version: (params.get(PARAM_VERSION) ?? "").trim(),
    file: (params.get(PARAM_FILE_NAME) ?? params.get("file") ?? "").trim(),
    tag: params.get(PARAM_TAG) ?? "",
    dateRange: (params.get(PARAM_DATE_RANGE) ?? "") as DateRangePreset,
  };
}

function findMatchingVersion(
  releases: ReleaseVersion[],
  { release, version, file }: UrlTarget
): ReleaseVersion | null {
  const norm = (s?: string) => (s ?? "").trim().toLowerCase();
  const r = norm(release);
  const v = norm(version);
  const f = norm(file);

  // 1. Exact v2 match (release_name + version_name)
  if (r && v) {
    const exact = releases.find(
      (rv) =>
        norm(rv.release_name) === r && norm(getVersionIdentifier(rv)) === v
    );
    if (exact) return exact;
  }

  // 2. Legacy match: release_name, version_name, OR "release_name version_name" + optional file
  if (r || f) {
    const match = releases.find((rv) => {
      const rvRelease = norm(rv.release_name);
      const rvVersion = norm(getVersionIdentifier(rv));
      const rvCombined = `${rvRelease} ${rvVersion}`.trim();

      const releaseMatches =
        !r || rvRelease === r || rvVersion === r || rvCombined === r;

      const fileMatches =
        !f || rv.files?.some((rf) => norm(rf.file_name) === f);

      return releaseMatches && fileMatches;
    });
    if (match) return match;
  }

  // 3. Fallback: match by release_name, version_name, or combined name only
  if (r) {
    return (
      releases.find((rv) => {
        const rvRelease = norm(rv.release_name);
        const rvVersion = norm(getVersionIdentifier(rv));
        return (
          rvRelease === r ||
          rvVersion === r ||
          `${rvRelease} ${rvVersion}`.trim() === r
        );
      }) ?? null
    );
  }

  return null;
}

function writeUrlState(
  state: {
    release: string;
    version: string;
    tag: string;
    dateRange: DateRangePreset;
  },
  mode: "push" | "replace"
) {
  const url = new URL(window.location.href);

  // Normalize legacy `file` param to `filename` before removing obsolete params
  const legacyFile = url.searchParams.get("file");
  if (legacyFile && !url.searchParams.get(PARAM_FILE_NAME)) {
    url.searchParams.set(PARAM_FILE_NAME, legacyFile);
  }
  LEGACY_PARAMS.forEach((p) => url.searchParams.delete(p));

  if (state.release && state.version) {
    url.searchParams.set(PARAM_RELEASE, state.release);
    url.searchParams.set(PARAM_VERSION, state.version);
    // Keep any existing `filename` param while viewing this version
  } else {
    url.searchParams.delete(PARAM_RELEASE);
    url.searchParams.delete(PARAM_VERSION);
    url.searchParams.delete(PARAM_FILE_NAME);
  }

  if (state.tag) {
    url.searchParams.set(PARAM_TAG, state.tag);
  } else {
    url.searchParams.delete(PARAM_TAG);
  }

  if (state.dateRange) {
    url.searchParams.set(PARAM_DATE_RANGE, state.dateRange);
  } else {
    url.searchParams.delete(PARAM_DATE_RANGE);
  }

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentUrl) return;

  window.history[mode === "push" ? "pushState" : "replaceState"](
    null,
    "",
    nextUrl
  );
}

interface UseReleaseVersionsUrlSyncOptions {
  enabled: boolean;
  releases: ReleaseVersion[];
  tag: string;
  setTag: (tag: string) => void;
  dateRange: DateRangePreset;
  setDateRange: (range: DateRangePreset) => void;
  selectedVersion: ReleaseVersion | null;
  setSelectedVersionState: (version: ReleaseVersion | null) => void;
  // Used to stop waiting on a URL-selected version if the releases never load.
  isLoading?: boolean;
  error?: Error | null;
}

/**
 * Synchronizes release filters and active version drill-down with URL query params
 * (including backwards compatibility for legacy v1 params) and browser Back/Forward
 * navigation when `enabled` is true.
 */
export function useReleaseVersionsUrlSync({
  enabled,
  releases,
  tag,
  setTag,
  dateRange,
  setDateRange,
  selectedVersion,
  setSelectedVersionState,
  isLoading = false,
  error = null,
}: UseReleaseVersionsUrlSyncOptions) {
  const pendingSelectionRef = useRef<UrlTarget | null>(null);
  const hasInitializedFromUrlRef = useRef(false);

  // True from the first render while the URL names a release/file that hasn't
  // been resolved to a version yet. Lets the UI show a loading state instead of
  // briefly flashing the release list (and its filter bar) before the version's
  // file view appears.
  const [isRestoringFromUrl, setIsRestoringFromUrl] = useState<boolean>(() => {
    if (!enabled) return false;
    const initial = readUrlState();
    return Boolean(initial.release || initial.file);
  });

  // 1. Get initial state from URL on mount
  useEffect(() => {
    if (!enabled) return;

    const initial = readUrlState();
    if (initial.tag) setTag(initial.tag);
    if (initial.dateRange) setDateRange(initial.dateRange);
    if (initial.release || initial.file) {
      pendingSelectionRef.current = {
        release: initial.release,
        version: initial.version,
        file: initial.file,
      };
    }
    hasInitializedFromUrlRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // 2. Resolve deferred URL version selection once releases finish loading
  useEffect(() => {
    if (!enabled) return;
    const pending = pendingSelectionRef.current;
    if (!pending || releases.length === 0) return;

    const match = findMatchingVersion(releases, pending);
    if (match) setSelectedVersionState(match);
    pendingSelectionRef.current = null;
    setIsRestoringFromUrl(false);
  }, [enabled, releases, setSelectedVersionState]);

  // Don't wait forever if the releases fail to load or come back empty.
  useEffect(() => {
    if (!isRestoringFromUrl) return;
    if (error || (!isLoading && releases.length === 0)) {
      pendingSelectionRef.current = null;
      setIsRestoringFromUrl(false);
    }
  }, [isRestoringFromUrl, isLoading, error, releases]);

  // 3. Keep URL query params in sync when filters or selection change
  useEffect(() => {
    if (
      !enabled ||
      !hasInitializedFromUrlRef.current ||
      pendingSelectionRef.current
    ) {
      return;
    }

    writeUrlState(
      {
        release: selectedVersion?.release_name ?? "",
        version: selectedVersion ? getVersionIdentifier(selectedVersion) : "",
        tag,
        dateRange,
      },
      "replace"
    );
  }, [enabled, tag, dateRange, selectedVersion]);

  // 4. Respond to browser Back / Forward navigation
  useEffect(() => {
    if (!enabled) return undefined;

    const handlePopState = () => {
      const urlState = readUrlState();
      setTag(urlState.tag);
      setDateRange(urlState.dateRange);

      if (urlState.release || urlState.file) {
        const target: UrlTarget = {
          release: urlState.release,
          version: urlState.version,
          file: urlState.file,
        };
        const match = findMatchingVersion(releases, target);
        if (match) {
          pendingSelectionRef.current = null;
          setSelectedVersionState(match);
        } else {
          pendingSelectionRef.current = target;
        }
      } else {
        pendingSelectionRef.current = null;
        setSelectedVersionState(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [enabled, releases, setTag, setDateRange, setSelectedVersionState]);

  const pushVersionToUrl = useCallback(
    (version: ReleaseVersion | null) => {
      if (!enabled) return;
      writeUrlState(
        {
          release: version?.release_name ?? "",
          version: version ? getVersionIdentifier(version) : "",
          tag,
          dateRange,
        },
        "push"
      );
    },
    [enabled, tag, dateRange]
  );

  return { pushVersionToUrl, isRestoringFromUrl };
}
