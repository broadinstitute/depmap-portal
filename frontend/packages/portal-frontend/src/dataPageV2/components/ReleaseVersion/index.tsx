import React from "react";
import { ReleaseVersion } from "@depmap/types";
import dataPageStyles from "src/dataPageV2/styles.scss";
import { useReleaseVersion } from "./useReleaseVersion";
import ReleaseHeader from "./ReleaseHeader";
import styles from "./Release.scss";
import ReleaseBody from "./ReleaseBody";

interface ReleaseProps {
  releaseName: string;
  versions: ReleaseVersion[];
  onViewVersion: (version: ReleaseVersion) => void;
}

const Release: React.FC<ReleaseProps> = ({
  releaseName,
  versions,
  onViewVersion,
}) => {
  const { uniqueVersions, latestVersion, formattedDate } = useReleaseVersion(
    versions
  );

  return (
    <div className={`${dataPageStyles.Release} ${styles.releaseCard}`}>
      <ReleaseHeader releaseName={releaseName} formattedDate={formattedDate} />

      {latestVersion && (
        <ReleaseBody
          versions={uniqueVersions}
          latestVersion={latestVersion}
          onViewVersion={onViewVersion}
        />
      )}
    </div>
  );
};

export default Release;
