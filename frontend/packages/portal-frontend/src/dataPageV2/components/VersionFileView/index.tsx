import React from "react";
import { ReleaseVersion } from "@depmap/types";
import { useVersionFiles } from "./useVersionFiles";
import { useFilteredReleaseFiles } from "./useFilteredReleaseFiles";
import VersionHeader from "./VersionHeader";
import DataTags from "./DataTags";
import FilesFilterToolbar from "./FilesFilterToolbar";
import FileGroupSection from "./FileGroupSection";
import FilesTable from "./FilesTable";
import styles from "./VersionFileView.scss";

interface VersionFileViewProps {
  version: ReleaseVersion;
  onBack: () => void;
}

const VersionFileView: React.FC<VersionFileViewProps> = ({
  version,
  onBack,
}) => {
  const { files, isLoading, errorMessage } = useVersionFiles(version);
  const {
    searchQuery,
    setSearchQuery,
    selectedTag,
    setSelectedTag,
    tagTabs,
    filteredFiles,
    primaryFiles,
    secondaryFiles,
    hasActiveFilters,
    resetFilters,
  } = useFilteredReleaseFiles(files);

  const renderFilesSection = () => {
    if (isLoading) {
      return (
        <div className={styles.loadingState}>Loading release files...</div>
      );
    }

    if (errorMessage) {
      return <div className={styles.errorState}>{errorMessage}</div>;
    }

    return (
      <section aria-label="Files by Data Tag" className={styles.filesWorkspace}>
        <div className={styles.filesWorkspaceHeader}>
          <div className={styles.workspaceTitleRow}>
            <div className={styles.workspaceTitleGroup}>
              <h3 className={styles.workspaceTitle}>Files by Data Tag</h3>
              <span className={styles.workspaceSubtitle}>
                Select a data tag to filter files
              </span>
            </div>
          </div>

          <DataTags
            totalFilesCount={files.length}
            tabs={tagTabs}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
          />
        </div>

        <FilesFilterToolbar
          totalCount={files.length}
          filteredCount={filteredFiles.length}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
        />

        <div role="tabpanel" className={styles.fileGroupsContainer}>
          {filteredFiles.length === 0 ? (
            <FilesTable files={[]} />
          ) : (
            <>
              <FileGroupSection
                title="Primary Files"
                subtitle="Core release datasets and primary matrices"
                files={primaryFiles}
                releaseTerms={version.terms}
                variant="primary"
              />
              <FileGroupSection
                title="Supplemental Files"
                subtitle="Supporting metadata, mappings, and auxiliary files"
                files={secondaryFiles}
                releaseTerms={version.terms}
                variant="supplemental"
              />
            </>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className={styles.container}>
      <VersionHeader version={version} onBack={onBack} />
      <hr className={styles.sectionDivider} />
      {renderFilesSection()}
    </div>
  );
};

export default VersionFileView;
