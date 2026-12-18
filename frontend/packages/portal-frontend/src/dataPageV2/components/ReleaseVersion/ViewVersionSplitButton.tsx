import React, { useEffect, useRef, useState } from "react";
import { ReleaseVersion } from "@depmap/types";
import styles from "./ViewVersionSplitButton.scss";

interface ViewVersionSplitButtonProps {
  // Ordered newest first. The first entry is treated as the latest version.
  versions: ReleaseVersion[];
  onViewVersion: (version: ReleaseVersion) => void;
}

const ViewVersionSplitButton: React.FC<ViewVersionSplitButtonProps> = ({
  versions,
  onViewVersion,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const latest = versions[0];
  const hasMultipleVersions = versions.length > 1;
  const menuId = `versions-menu-${latest.release_name}`.replace(/\s+/g, "-");

  // Close the menu on outside click or Escape.
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        toggleRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Move focus into the menu (first item) whenever it opens.
  useEffect(() => {
    if (isOpen) {
      itemRefs.current[0]?.focus();
    }
  }, [isOpen]);

  const focusItem = (index: number) => {
    const count = versions.length;
    itemRefs.current[(index + count) % count]?.focus();
  };

  const handleToggleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" && !isOpen) {
      event.preventDefault();
      setIsOpen(true);
    }
  };

  const handleMenuKeyDown = (event: React.KeyboardEvent) => {
    const current = itemRefs.current.findIndex(
      (el) => el === document.activeElement
    );

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusItem(current + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusItem(current - 1);
        break;
      case "Home":
        event.preventDefault();
        focusItem(0);
        break;
      case "End":
        event.preventDefault();
        focusItem(versions.length - 1);
        break;
      case "Tab":
        // Let focus move on naturally, but close the menu behind it.
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  const handleSelect = (version: ReleaseVersion) => {
    setIsOpen(false);
    onViewVersion(version);
  };

  return (
    <div
      className={`${styles.container} ${isOpen ? styles.containerOpen : ""}`}
      ref={containerRef}
    >
      <button
        type="button"
        className={styles.primaryButton}
        onClick={() => onViewVersion(latest)}
      >
        <span>{`See ${latest.version_name}`}</span>
        <span aria-hidden="true">→</span>
      </button>

      {hasMultipleVersions && (
        <button
          ref={toggleRef}
          type="button"
          className={styles.versionsButton}
          aria-haspopup="true"
          aria-expanded={isOpen}
          aria-controls={isOpen ? menuId : undefined}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={handleToggleKeyDown}
        >
          <span>{`${versions.length} versions`}</span>
          <span className={styles.caret} aria-hidden="true" />
        </button>
      )}

      {hasMultipleVersions && isOpen && (
        <div
          id={menuId}
          role="menu"
          tabIndex={-1}
          className={styles.menu}
          onKeyDown={handleMenuKeyDown}
        >
          <div className={styles.menuHeading}>All versions</div>
          {versions.map((version, index) => (
            <button
              key={version.version_name}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={`${styles.menuItem} ${
                index === 0 ? styles.menuItemLatest : ""
              }`}
              onClick={() => handleSelect(version)}
            >
              <span>{version.version_name}</span>
              {index === 0 && <span className={styles.latestTag}>Latest</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default ViewVersionSplitButton;
