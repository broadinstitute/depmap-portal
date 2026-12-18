import React, { useEffect, useMemo, useState } from "react";
import { breadboxAPI } from "@depmap/api";
import { toPortalLink } from "@depmap/globals";
import SliceTable from "@depmap/slice-table";
import type { CustomColumn } from "@depmap/slice-table";
import type { SliceQuery } from "@depmap/types";
import PlotlyLoader from "src/plot/components/PlotlyLoader";
import styles from "./CompoundsPage.scss";

type CellArgs = { getValue: () => unknown };

const INDEX_TYPE = "compound_v2";
const METADATA_DATASET_ID = "compound_v2_metadata";

// The table's own id and label columns already show the compound's ID and name.
const METADATA_COLUMNS = [
  "TargetOrMechanism",
  "EntrezIDsOfTargets",
  "Synonyms",
  "ChEMBLID",
  "PubChemCID",
];

// Hoisted so the prop is referentially stable.
const HIDDEN_DATASETS = new Set([METADATA_DATASET_ID]);

const INITIAL_SLICES: SliceQuery[] = METADATA_COLUMNS.map((identifier) => ({
  dataset_id: METADATA_DATASET_ID,
  identifier_type: "column",
  identifier,
}));

// Synonyms may arrive as a JSON-encoded list (or an actual array).
function formatSynonyms(value: unknown) {
  let parsed = value;

  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch (e) {
      return value;
    }
  }

  return Array.isArray(parsed) ? parsed.join(", ") : formatCell(parsed);
}

// Datasets opt in to appearing in the compound list by setting this metadata
// field; its value is the label shown for the dataset.
const DATASET_LABEL_METADATA_KEY = "compound_table_dataset_label";

// Gene identifiers are Entrez IDs; the label is the gene symbol.
async function fetchEntrezToSymbol() {
  const genes = await breadboxAPI.getDimensionTypeIdentifiers("gene");

  return new Map(genes.map((gene) => [String(gene.id), gene.label]));
}

// Returns dataset label -> set of feature IDs in that dataset.
async function fetchCompoundListDatasetFeatures() {
  const datasets = await breadboxAPI.getDatasets({
    feature_type: "compound_v2",
  });

  const labeled = datasets.flatMap((d) => {
    const label = d.dataset_metadata?.[DATASET_LABEL_METADATA_KEY];

    return typeof label === "string" && label.trim()
      ? [{ id: d.id, label: label.trim() }]
      : [];
  });

  const featureLists = await Promise.all(
    labeled.map((d) => breadboxAPI.getDatasetFeatures(d.id))
  );

  // Labels are expected to be unique across datasets.
  return new Map(
    labeled.map((d, i) => [
      d.label,
      new Set(featureLists[i].map((feature) => feature.id)),
    ])
  );
}

// Each dataset gets a stable color (by its position in the names list) so it
// can be recognized at a glance across rows.
const PILL_COLORS = [
  { background: "#d6e4f5", color: "#1b4a7a" },
  { background: "#fbe3c4", color: "#7a4510" },
  { background: "#d4ecd9", color: "#1d5a2e" },
  { background: "#f2d5e8", color: "#7a2466" },
  { background: "#e5dcf5", color: "#4a2d85" },
  { background: "#f7f0b8", color: "#6b5d00" },
  { background: "#cfeaea", color: "#175a5a" },
  { background: "#f5d2d2", color: "#8a2222" },
];

function DatasetPill({
  name,
  colorIndex,
  selected = false,
  onClick = undefined,
}: {
  name: string;
  colorIndex: number;
  selected?: boolean;
  onClick?: () => void;
}) {
  const color = PILL_COLORS[colorIndex % PILL_COLORS.length];

  const style: React.CSSProperties = {
    ...color,
    display: "inline-block",
    padding: "1px 10px",
    margin: onClick ? "4px 6px 4px 2px" : "0 4px 0 0",
    borderRadius: 999,
    fontSize: 12,
    whiteSpace: "nowrap",
    border: "none",
  };

  // Static pill (used in table rows). No vertical margin: table rows have a
  // fixed height, and extra margin makes the pills wrap onto a second line.
  if (!onClick) {
    return (
      <span
        style={{
          ...style,
          padding: "0 10px",
          lineHeight: "18px",
          verticalAlign: "middle",
        }}
      >
        {name}
      </span>
    );
  }

  // Toggleable pill (used as a filter). Unselected ones are dimmed.
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      style={{
        ...style,
        cursor: "pointer",
        opacity: selected ? 1 : 0.55,
        outline: selected ? `2px solid ${color.color}` : undefined,
      }}
    >
      {name}
    </button>
  );
}

const LINK_BUILDERS: Record<string, (id: string) => string> = {
  ChEMBLID: (id) =>
    `https://www.ebi.ac.uk/chembl/explore/compound/${encodeURIComponent(id)}`,
  PubChemCID: (id) =>
    `https://pubchem.ncbi.nlm.nih.gov/compound/${encodeURIComponent(id)}`,
};

// Accepts a single ID or a JSON-encoded list of IDs.
function parseIds(value: unknown): string[] {
  let parsed = value;

  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch (e) {
      parsed = value;
    }
  }

  return (
    (Array.isArray(parsed) ? parsed : [parsed])
      .filter((id) => id !== null && id !== undefined && id !== "")
      // numeric IDs can come back as floats (e.g. 2244.0)
      .map((id) => String(id).trim().replace(/\.0+$/, ""))
  );
}

function IdLinks({
  ids,
  makeUrl,
}: {
  ids: string[];
  makeUrl: (id: string) => string;
}) {
  return (
    <>
      {ids.map((id, i) => (
        <React.Fragment key={id}>
          {i > 0 && ", "}
          <a href={makeUrl(id)} target="_blank" rel="noopener noreferrer">
            {id}
          </a>
        </React.Fragment>
      ))}
    </>
  );
}

function formatCell(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function CompoundsPage() {
  const [datasetFeatures, setDatasetFeatures] = useState<Map<
    string,
    Set<string>
  > | null>(null);
  const [entrezToSymbol, setEntrezToSymbol] = useState<Map<
    string,
    string
  > | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedDatasets, setSelectedDatasets] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchEntrezToSymbol(), fetchCompoundListDatasetFeatures()])
      .then(([symbols, features]) => {
        if (!cancelled) {
          setEntrezToSymbol(symbols);
          setDatasetFeatures(features);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const allDatasetNames = useMemo(
    () => (datasetFeatures ? Array.from(datasetFeatures.keys()) : []),
    [datasetFeatures]
  );

  // The one computed column. The table's row ID is the compound ID, which is
  // also the feature ID in the datasets.
  const customColumns = useMemo<CustomColumn[]>(
    () => [
      {
        id: "datasets",
        header: () => "Datasets",
        csvHeader: "Datasets",
        width: 320,
        accessorFn: (row) =>
          allDatasetNames
            .filter((name) => datasetFeatures?.get(name)?.has(String(row.id)))
            .join(", "),
        cell: ({ row }) => {
          const names = allDatasetNames.filter((name) =>
            datasetFeatures?.get(name)?.has(row.id)
          );

          return (
            <div
              title={names.join(", ")}
              style={{
                // Table rows are a fixed 35px with 7px of padding, leaving
                // 21px; content any taller makes rows overlap their borders.
                height: 21,
                lineHeight: "21px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {names.map((name) => (
                <DatasetPill
                  key={name}
                  name={name}
                  colorIndex={allDatasetNames.indexOf(name)}
                />
              ))}
            </div>
          );
        },
      },
    ],
    [allDatasetNames, datasetFeatures]
  );

  // Scopes the table to compounds present in every selected dataset.
  const implicitFilter = useMemo(() => {
    if (selectedDatasets.length === 0) {
      return undefined;
    }

    return ({ id }: { id: string }) =>
      selectedDatasets.every((name) => datasetFeatures?.get(name)?.has(id));
  }, [selectedDatasets, datasetFeatures]);

  const getColumnDisplayOptions = useMemo(
    () => (sliceQuery: SliceQuery) => {
      const { identifier } = sliceQuery;

      if (identifier === "Synonyms") {
        return {
          width: 300,
          cell: (args: CellArgs) => formatSynonyms(args.getValue()),
        };
      }

      if (identifier === "EntrezIDsOfTargets") {
        return {
          header: () => "Targets",
          cell: (args: CellArgs) => (
            <IdLinks
              ids={parseIds(args.getValue()).map(
                (id) => entrezToSymbol?.get(id) || id
              )}
              makeUrl={(symbol) =>
                toPortalLink(`/gene/${encodeURIComponent(symbol)}`)
              }
            />
          ),
        };
      }

      const makeUrl = LINK_BUILDERS[identifier];

      if (makeUrl) {
        return {
          cell: (args: CellArgs) => (
            <IdLinks ids={parseIds(args.getValue())} makeUrl={makeUrl} />
          ),
        };
      }

      return null;
    },
    [entrezToSymbol]
  );

  const toggleDataset = (name: string) => {
    setSelectedDatasets((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  if (error) {
    return <div className="container">Failed to load compounds: {error}</div>;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>Compounds</h1>
      </header>
      <main className={styles.main}>
        <section className={styles.filters}>
          <div className={styles.filtersTitle}>
            <span>Datasets</span>
            <button
              type="button"
              className={styles.resetButton}
              disabled={selectedDatasets.length === 0}
              onClick={() => setSelectedDatasets([])}
            >
              reset all
            </button>
          </div>
          <div className={styles.filtersBody}>
            <div className={styles.filterLabel}>Must be in all selected</div>
            {allDatasetNames.map((name, i) => (
              <div key={name}>
                <DatasetPill
                  name={name}
                  colorIndex={i}
                  selected={selectedDatasets.includes(name)}
                  onClick={() => toggleDataset(name)}
                />
              </div>
            ))}
          </div>
        </section>
        <section className={styles.content}>
          <SliceTable
            PlotlyLoader={PlotlyLoader}
            index_type_name={INDEX_TYPE}
            isLoading={!datasetFeatures || !entrezToSymbol}
            getInitialState={() => ({ initialSlices: INITIAL_SLICES })}
            customColumns={customColumns}
            getColumnDisplayOptions={getColumnDisplayOptions}
            implicitFilter={implicitFilter}
            hiddenDatasets={HIDDEN_DATASETS}
            containerClassName={styles.table}
            downloadFilename="compounds.csv"
          />
        </section>
      </main>
    </div>
  );
}

export default CompoundsPage;
