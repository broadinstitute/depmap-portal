import React, { useEffect, useMemo, useState } from "react";
import { breadboxAPI } from "@depmap/api";
import { toPortalLink } from "@depmap/globals";

type Columns = { [column: string]: Record<string, any> };

const DATASET_ID = "compound_v2_metadata";

const PAGE_SIZE = 50;
const SEARCH_DEBOUNCE_MS = 250;
const SEARCH_COLUMNS = ["label", "CompoundID", "TargetOrMechanism", "Synonyms"];

// A derived column: gene symbols looked up from EntrezIDsOfTargets.
const TARGETS_COLUMN = "targets";
const ENTREZ_COLUMN = "EntrezIDsOfTargets";

const DISPLAY_COLUMNS = [
  "CompoundID",
  "label",
  "TargetOrMechanism",
  TARGETS_COLUMN,
  "Synonyms",
  "ChEMBLID",
  "PubChemCID",
];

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

const AUC_UNITS = ["auc", "log2(auc)"];

// Datasets whose names contain any of these (case-insensitive) are excluded.
const EXCLUDED_NAME_TERMS = ["predicted", " lum ", " seq "];

function isExcludedName(name: string) {
  const lower = name.toLowerCase();
  return EXCLUDED_NAME_TERMS.some((term) => lower.includes(term));
}

// Names look like "CTD^2 (log2 AUC)"; drop the parenthesized units.
function stripParentheses(name: string) {
  return name
    .replace(/\([^)]*\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Map verbose dataset names (after stripping parentheses) to display labels.
const DISPLAY_NAME_RULES: [RegExp, string][] = [
  [/^PRISM Repurposing Secondary$/i, "PRISM Repurposing"],
  [/^PRISM OncRef\b.*$/i, "PRISM OncRef"],
];

function displayName(name: string) {
  const stripped = stripParentheses(name);
  const rule = DISPLAY_NAME_RULES.find(([pattern]) => pattern.test(stripped));

  return rule ? rule[1] : stripped;
}

// Returns display name -> set of feature IDs in the dataset(s) with that name.
// Gene identifiers are Entrez IDs; the label is the gene symbol.
async function fetchEntrezToSymbol() {
  const genes = await breadboxAPI.getDimensionTypeIdentifiers("gene");

  return new Map(genes.map((gene) => [String(gene.id), gene.label]));
}

async function fetchAucDatasetFeatures() {
  const datasets = await breadboxAPI.getDatasets({
    feature_type: "compound_v2",
  });

  const aucDatasets = datasets.filter(
    (d) =>
      d.format === "matrix_dataset" &&
      AUC_UNITS.includes(d.units.trim().toLowerCase()) &&
      !isExcludedName(d.name)
  );

  const featureLists = await Promise.all(
    aucDatasets.map((d) => breadboxAPI.getDatasetFeatures(d.id))
  );

  // Different versions may share a display name (e.g. different units), so
  // merge their features under one entry.
  const result = new Map<string, Set<string>>();

  aucDatasets.forEach((d, i) => {
    const name = displayName(d.name);
    const ids = result.get(name) || new Set<string>();

    featureLists[i].forEach((feature) => ids.add(feature.id));
    result.set(name, ids);
  });

  return result;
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
    margin: "2px 4px 2px 0",
    borderRadius: 999,
    fontSize: 12,
    whiteSpace: "nowrap",
    border: "none",
  };

  // Static pill (used in table rows).
  if (!onClick) {
    return <span style={style}>{name}</span>;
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

function targetSymbols(
  entrezValue: unknown,
  entrezToSymbol: Map<string, string>
) {
  // Fall back to the raw Entrez ID when a gene is unknown.
  return parseIds(entrezValue).map((id) => entrezToSymbol.get(id) || id);
}

function renderCell(
  column: string,
  value: unknown,
  entrezValue: unknown,
  entrezToSymbol: Map<string, string>
) {
  if (column === TARGETS_COLUMN) {
    return (
      <IdLinks
        ids={targetSymbols(entrezValue, entrezToSymbol)}
        makeUrl={(symbol) =>
          toPortalLink(`/gene/${encodeURIComponent(symbol)}`)
        }
      />
    );
  }

  if (column === "Synonyms") {
    return formatSynonyms(value);
  }

  const makeUrl = LINK_BUILDERS[column];

  if (makeUrl) {
    return <IdLinks ids={parseIds(value)} makeUrl={makeUrl} />;
  }

  return formatCell(value);
}

function formatCell(value: unknown) {
  if (value === null || value === undefined) {
    return "";
  }

  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function CompoundsPage() {
  const [data, setData] = useState<Columns | null>(null);
  const [datasetFeatures, setDatasetFeatures] = useState<Map<
    string,
    Set<string>
  > | null>(null);
  const [entrezToSymbol, setEntrezToSymbol] = useState<Map<
    string,
    string
  > | null>(null);
  const [error, setError] = useState<string | null>(null);
  // `searchInput` tracks the text box; `searchText` trails it by a short delay
  // so filtering doesn't run on every keystroke.
  const [searchInput, setSearchInput] = useState("");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(0);
  const [selectedDatasets, setSelectedDatasets] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      breadboxAPI.getTabularDatasetData(DATASET_ID, {
        columns: DISPLAY_COLUMNS.filter((c) => c !== TARGETS_COLUMN).concat(
          ENTREZ_COLUMN
        ),
      }),
      fetchEntrezToSymbol(),
      fetchAucDatasetFeatures(),
    ])
      .then(([result, symbols, features]) => {
        if (!cancelled) {
          setData(result);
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

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setSearchText(searchInput),
      SEARCH_DEBOUNCE_MS
    );

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [searchText, selectedDatasets]);

  const allDatasetNames = useMemo(
    () => (datasetFeatures ? Array.from(datasetFeatures.keys()) : []),
    [datasetFeatures]
  );

  const columns = useMemo(
    () =>
      data
        ? DISPLAY_COLUMNS.filter(
            (column) => column === TARGETS_COLUMN || column in data
          )
        : [],
    [data]
  );

  // One entry per compound, with its datasets and searchable text precomputed.
  const rows = useMemo(() => {
    if (!data || !datasetFeatures || !entrezToSymbol) {
      return [];
    }

    const rowIds = Array.from(
      new Set(columns.flatMap((column) => Object.keys(data[column] || {})))
    );

    return rowIds.map((rowId) => {
      const datasets = allDatasetNames.filter((name) =>
        datasetFeatures.get(name)?.has(data.CompoundID?.[rowId])
      );

      const searchable = SEARCH_COLUMNS.map((column) =>
        column === "Synonyms"
          ? formatSynonyms(data[column]?.[rowId])
          : formatCell(data[column]?.[rowId])
      )
        .concat(targetSymbols(data[ENTREZ_COLUMN]?.[rowId], entrezToSymbol))
        .join("\n")
        .toLowerCase();

      return { rowId, datasets, searchable };
    });
  }, [data, datasetFeatures, entrezToSymbol, columns, allDatasetNames]);

  const visibleRows = useMemo(() => {
    const terms = searchText.toLowerCase().split(/\s+/).filter(Boolean);

    return rows.filter(
      (row) =>
        // Every search term must appear somewhere in the searchable columns.
        terms.every((term) => row.searchable.includes(term)) &&
        // The compound must be in every selected dataset.
        selectedDatasets.every((name) => row.datasets.includes(name))
    );
  }, [rows, searchText, selectedDatasets]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const pageRows = visibleRows.slice(
    currentPage * PAGE_SIZE,
    (currentPage + 1) * PAGE_SIZE
  );

  if (error) {
    return <div className="container">Failed to load compounds: {error}</div>;
  }

  if (!data || !datasetFeatures || !entrezToSymbol) {
    return <div className="container">Loading…</div>;
  }

  const toggleDataset = (name: string) => {
    setSelectedDatasets((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  return (
    <div className="container-fluid">
      <h1>Compounds</h1>
      <div style={{ marginBottom: 12 }}>
        <input
          type="search"
          className="form-control"
          style={{ maxWidth: 480, marginBottom: 8 }}
          placeholder="Search name, ID, target/mechanism, targets or synonyms"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <div>
          <span style={{ marginRight: 8 }}>Datasets (must be in all):</span>
          {allDatasetNames.map((name, i) => (
            <DatasetPill
              key={name}
              name={name}
              colorIndex={i}
              selected={selectedDatasets.includes(name)}
              onClick={() => toggleDataset(name)}
            />
          ))}
          {selectedDatasets.length > 0 && (
            <button
              type="button"
              className="btn btn-link btn-sm"
              onClick={() => setSelectedDatasets([])}
            >
              clear
            </button>
          )}
        </div>
        <div style={{ marginTop: 4, color: "#666" }}>
          Showing {visibleRows.length} of {rows.length} compounds
          {visibleRows.length > 0 &&
            ` (rows ${currentPage * PAGE_SIZE + 1}–${
              currentPage * PAGE_SIZE + pageRows.length
            })`}
        </div>
      </div>
      <div style={{ overflow: "auto" }}>
        <table className="table table-striped table-condensed">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
              <th>Datasets</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map(({ rowId, datasets }) => (
              <tr key={rowId}>
                {columns.map((column) => (
                  <td key={column}>
                    {renderCell(
                      column,
                      data[column]?.[rowId],
                      data[ENTREZ_COLUMN]?.[rowId],
                      entrezToSymbol
                    )}
                  </td>
                ))}
                <td>
                  {datasets.map((name) => (
                    <DatasetPill
                      key={name}
                      name={name}
                      colorIndex={allDatasetNames.indexOf(name)}
                    />
                  ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div style={{ margin: "8px 0 24px" }}>
          <button
            type="button"
            className="btn btn-default btn-sm"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
          >
            Previous
          </button>
          <span style={{ margin: "0 12px" }}>
            Page {currentPage + 1} of {pageCount}
          </span>
          <button
            type="button"
            className="btn btn-default btn-sm"
            disabled={currentPage >= pageCount - 1}
            onClick={() => setPage(currentPage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default CompoundsPage;
