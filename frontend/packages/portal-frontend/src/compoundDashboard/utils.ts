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

export const COMPOUND_DASHBOARD_DATASET_IDS = [
  "Prism_oncology_unified_AUC",
  "Prism_oncology_seq_AUC",
  "Prism_oncology_AUC",
  "Rep_all_single_pt",
];

const normalize = (text: string) =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

// Finds the dataset ID matching a dataset label (e.g. "OncRef Seq"). Matching
// is case-insensitive and also accepts a raw dataset ID. Returns null when
// the label is empty or doesn't match anything.
export const findDatasetId = (label: string | null | undefined) => {
  if (!label) {
    return null;
  }

  const wanted = normalize(label);

  return (
    COMPOUND_DASHBOARD_DATASET_IDS.find(
      (id) =>
        normalize(getDatasetLabelFromId(id)) === wanted ||
        normalize(id) === wanted
    ) || null
  );
};
