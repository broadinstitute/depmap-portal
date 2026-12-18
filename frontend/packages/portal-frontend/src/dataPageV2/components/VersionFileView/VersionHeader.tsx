import React from "react";
import { ReleaseVersion } from "@depmap/types";
import { Markdown } from "@depmap/common-components";
import { useDataPageConfig } from "src/dataPageV2/contexts/DataPageConfigContext";
import styles from "./VersionHeader.scss";
import { safeUrl } from "src/dataPage/utils";

interface VersionHeaderProps {
  version: ReleaseVersion;
  onBack: () => void;
}

const VersionHeader: React.FC<VersionHeaderProps> = ({ version, onBack }) => {
  const { dataUsageUrl } = useDataPageConfig();

  const formattedDate = version.version_date
    ? new Date(version.version_date).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  const trimmedFunding = version.funding?.trim();
  const trimmedCitation = version.citation?.trim();
  const hasBodyContent = Boolean(
    version.description || trimmedFunding || trimmedCitation || dataUsageUrl
  );

  return (
    <>
      <div className={styles.topNavBar}>
        <button type="button" className={styles.backButton} onClick={onBack}>
          <span className={styles.backArrow} aria-hidden="true">
            ←
          </span>
          <span>Back to Releases</span>
        </button>

        <div className={styles.breadcrumb}>
          <span>Releases</span>
          <span aria-hidden="true">/</span>
          <strong>{version.release_name}</strong>
        </div>
      </div>

      <section aria-label="Release Information" className={styles.overviewCard}>
        <div
          className={`${styles.overviewHeader} ${
            hasBodyContent ? styles.withDescription : ""
          }`}
        >
          <div className={styles.overviewTitleGroup}>
            <span className={styles.releaseLabel}>Release</span>
            <h2>{version.release_name}</h2>
            {version.version_name && (
              <span className={styles.versionBadge}>
                {version.version_name}
              </span>
            )}
          </div>

          {formattedDate && (
            <span className={styles.publishedDate}>
              Published {formattedDate}
            </span>
          )}
        </div>

        {version.description && (
          <div
            className={styles.description}
            dangerouslySetInnerHTML={{ __html: version.description }}
          />
        )}

        {trimmedCitation && (
          <div className={styles.citationSection}>
            <span className={styles.citationLabel}>Data Usage</span>
            <div style={{ paddingBottom: 8 }}>
              <h5>Please cite the following when using these data</h5>
            </div>
            <div className={styles.citationText}>
              <Markdown>{trimmedCitation}</Markdown>
            </div>
          </div>
        )}

        {trimmedFunding && (
          <div className={styles.fundingSection}>
            <span className={styles.fundingLabel}>Funding</span>
            <p className={styles.fundingText}>{trimmedFunding}</p>
          </div>
        )}

        {dataUsageUrl && (
          <div>
            For datasets to use in publication, please see our{" "}
            <a target="_blank" rel="noreferrer" href={safeUrl(dataUsageUrl)}>
              data usage guidelines
            </a>
            .
          </div>
        )}
      </section>
    </>
  );
};

export default VersionHeader;
