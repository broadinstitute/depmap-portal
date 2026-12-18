import React, { useState } from "react";
import { ReleaseFile } from "@depmap/types";
import FilesTable from "./FilesTable";
import styles from "./VersionFileView.scss";

interface FileGroupSectionProps {
  title: string;
  subtitle: string;
  files: ReleaseFile[];
  releaseTerms?: string;
  variant?: "primary" | "supplemental";
  selectedFileName?: string;
  onSelectFile?: (fileName: string) => void;
}

const FileGroupSection: React.FC<FileGroupSectionProps> = ({
  title,
  subtitle,
  files,
  variant = "primary",
  releaseTerms = undefined,
  selectedFileName = undefined,
  onSelectFile = undefined,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  if (files.length === 0) return null;

  const bodyId = `file-group-body-${variant}`;
  const badgeClass =
    variant === "primary"
      ? styles.fileGroupCountBadge
      : styles.fileGroupCountBadgeSecondary;

  return (
    <div className={styles.fileGroupSection}>
      <h4 className={styles.fileGroupHeading}>
        <button
          type="button"
          className={`${styles.fileGroupHeader} ${
            isExpanded ? "" : styles.fileGroupHeaderCollapsed
          }`}
          aria-expanded={isExpanded}
          aria-controls={bodyId}
          onClick={() => setIsExpanded((prev) => !prev)}
        >
          <span className={styles.fileGroupTitleRow}>
            <span
              className={`${styles.fileGroupChevron} ${
                isExpanded ? "" : styles.fileGroupChevronCollapsed
              }`}
              aria-hidden="true"
            />
            <span className={styles.fileGroupTitle}>{title}</span>
            <span className={badgeClass}>{files.length}</span>
          </span>
          <span className={styles.fileGroupSubtitle}>{subtitle}</span>
        </button>
      </h4>

      {/* `hidden` (rather than unmounting) keeps each row's expanded state and
          the scroll-to-file behavior intact while a group is collapsed. */}
      <div id={bodyId} hidden={!isExpanded}>
        <FilesTable
          files={files}
          releaseTerms={releaseTerms}
          selectedFileName={selectedFileName}
          onSelectFile={onSelectFile}
        />
      </div>
    </div>
  );
};

export default FileGroupSection;
