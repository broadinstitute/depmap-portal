import React from "react";
import { ReleaseVersion } from "@depmap/types";
import globalDataPageStyles from "src/dataPageV2/styles.scss";
import styles from "./ReleaseBody.scss";
import { Markdown } from "@depmap/common-components";
import ViewVersionSplitButton from "./ViewVersionSplitButton";

interface ReleaseBodyProps {
  // All unique versions of this release, newest first.
  versions: ReleaseVersion[];
  latestVersion: ReleaseVersion;
  onViewVersion: (version: ReleaseVersion) => void;
}

const ReleaseBody: React.FC<ReleaseBodyProps> = ({
  versions,
  latestVersion,
  onViewVersion,
}) => (
  <div className={styles.body}>
    {latestVersion.description ? (
      <Markdown
        className={`${globalDataPageStyles.collapsiblePanelBodySection} ${styles.description}`}
      >
        {latestVersion.description}
      </Markdown>
    ) : (
      <div className={styles.emptyDescription}>
        No description available for this release version.
      </div>
    )}

    <div className={styles.actionRow}>
      <ViewVersionSplitButton
        versions={versions}
        onViewVersion={onViewVersion}
      />
    </div>
  </div>
);

export default ReleaseBody;
