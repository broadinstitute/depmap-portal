import React from "react";
import styles from "./ReleaseHeader.scss";

interface ReleaseHeaderProps {
  releaseName: string;
  formattedDate: string | null;
}

const ReleaseHeader: React.FC<ReleaseHeaderProps> = ({
  releaseName,
  formattedDate,
}) => (
  <div className={styles.header}>
    <h3>{releaseName}</h3>

    <div className={styles.metadataGroup}>
      {formattedDate && (
        <span className={styles.releaseDate}>Released {formattedDate}</span>
      )}
    </div>
  </div>
);

export default ReleaseHeader;
