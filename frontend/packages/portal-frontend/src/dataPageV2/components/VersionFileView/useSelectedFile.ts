import { useCallback, useState } from "react";

// Matches the param the release URL sync already preserves for deep links.
const PARAM_FILE_NAME = "filename";
const LEGACY_PARAM_FILE_NAME = "file";

const readFileNameFromUrl = (): string => {
  const params = new URLSearchParams(window.location.search);
  return (
    params.get(PARAM_FILE_NAME) ??
    params.get(LEGACY_PARAM_FILE_NAME) ??
    ""
  ).trim();
};

/**
 * Tracks the selected file row and mirrors it to the `filename` URL query
 * param, so the current URL always deep-links to the selected file. The URL is
 * updated with replaceState so moving through rows doesn't flood Back history.
 */
export function useSelectedFile() {
  const [selectedFileName, setSelectedFileName] = useState<string>(
    readFileNameFromUrl
  );

  const selectFile = useCallback((fileName: string) => {
    setSelectedFileName(fileName);

    const url = new URL(window.location.href);
    url.searchParams.set(PARAM_FILE_NAME, fileName);
    url.searchParams.delete(LEGACY_PARAM_FILE_NAME);
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  }, []);

  return { selectedFileName, selectFile };
}
