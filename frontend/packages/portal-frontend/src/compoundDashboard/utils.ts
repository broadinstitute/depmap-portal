export const getDatasetLabelFromId = (datasetId: string) => {
  if (datasetId === "Rep_all_single_pt") {
    return "Repurposing";
  }

  if (datasetId === "Prism_oncology_AUC") {
    return "OncRef Lum";
  }

  if (datasetId === "Prism_oncology_seq_AUC") {
    return "OncRef Seq";
  }

  if (datasetId === "Prism_oncology_unified_AUC") {
    return "OncRef Unified";
  }

  return "Unknown";
};

export const getDatasetIdFromLabel = (datasetLabel: string) => {
  if (datasetLabel === "Repurposing") {
    return "Rep_all_single_pt";
  }

  if (datasetLabel === "OncRef Seq") {
    return "Prism_oncology_seq_AUC";
  }

  if (datasetLabel === "OncRef Lum") {
    return "Prism_oncology_AUC";
  }

  if (datasetLabel === "OncRef Unified") {
    return "Prism_oncology_unified_AUC";
  }

  return "Unknown";
};

export const COMPOUND_DASHBOARD_DATASET_IDS = [
  "Prism_oncology_unified_AUC",
  "Prism_oncology_seq_AUC",
  "Prism_oncology_AUC",
  "Rep_all_single_pt",
];

const normalize = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

// Resolves the `dataset` query parameter (e.g. "?dataset=OncRef Seq") to a
// dataset ID. Accepts a dataset label (case-insensitive) or a raw dataset ID.
// Returns null when the parameter is absent or doesn't match anything.
export const getDatasetIdFromQuery = (search: string) => {
  const param = new URLSearchParams(search).get("dataset");

  if (!param) {
    return null;
  }

  const wanted = normalize(param);

  return (
    COMPOUND_DASHBOARD_DATASET_IDS.find(
      (id) =>
        normalize(getDatasetLabelFromId(id)) === wanted ||
        normalize(id) === wanted
    ) || null
  );
};
