import * as React from "react";
import { useState } from "react";
import { ListGroup, ListGroupItem, Panel } from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import { CmsMenu, CmsPostSummary } from "@depmap/types";
import styles from "src/resourcesV3/styles/ResourcesV3Page.scss";
import {
  menuContainsMenuSlug,
  menuContainsPostSlug,
} from "src/resourcesV3/utils/menuTree";

// Only indent up to this many nesting levels (0-indexed); anything deeper
// than this just reuses the deepest level's indentation.
const MAX_INDENT_DEPTH = 3;
const INDENT_PER_DEPTH_PX = 15;
const NAV_ITEM_BASE_PADDING_PX = 10;

interface MenuTreeNodeProps {
  menu: CmsMenu;
  slugToPostSummary: Record<string, CmsPostSummary>;
  selectedPostSlug: string | null;
  selectedMenuSlug: string | null;
  depth?: number;
}

export default function MenuTreeNode({
  menu,
  slugToPostSummary,
  selectedPostSlug,
  selectedMenuSlug,
  depth = 0,
}: MenuTreeNodeProps) {
  const navigate = useNavigate();
  const isDefaultExpanded =
    menuContainsPostSlug(menu, selectedPostSlug) ||
    menuContainsMenuSlug(menu, selectedMenuSlug);
  const [isOpen, setIsOpen] = useState(isDefaultExpanded);
  const indentPx = Math.min(depth, MAX_INDENT_DEPTH) * INDENT_PER_DEPTH_PX;
  // Posts belong to this menu, one level deeper than its own title, so they
  // always end up indented further than the menu heading they're under.
  const postIndentPx =
    Math.min(depth + 1, MAX_INDENT_DEPTH + 1) * INDENT_PER_DEPTH_PX;

  return (
    <Panel
      eventKey={menu.slug}
      defaultExpanded={isDefaultExpanded}
      onToggle={(e) => {
        setIsOpen(e);
      }}
    >
      <Panel.Heading>
        <Panel.Toggle
          componentClass="div"
          className={`${styles.navRow} ${styles.panelHeading} ${
            selectedMenuSlug === menu.slug ? styles.selectedMenu : ""
          }`}
          onClick={() => navigate(`/resources-v3/${menu.slug}`)}
        >
          <span
            className={styles.headingTitle}
            style={{ paddingLeft: indentPx }}
          >
            {menu.title}
          </span>
          <span
            className={
              isOpen ? "glyphicon glyphicon-minus" : "glyphicon glyphicon-plus"
            }
            aria-hidden="true"
            style={{
              gridArea: "glyph-symbol",
              float: "right",
              alignSelf: "center",
            }}
          />
        </Panel.Toggle>
      </Panel.Heading>
      <Panel.Collapse>
        <>
          {menu.child_menus.map((child: CmsMenu) => (
            <MenuTreeNode
              key={child.slug}
              menu={child}
              slugToPostSummary={slugToPostSummary}
              selectedPostSlug={selectedPostSlug}
              selectedMenuSlug={selectedMenuSlug}
              depth={depth + 1}
            />
          ))}
          <ListGroup>
            {menu.posts.map((postSlug: string) => {
              const post = slugToPostSummary[postSlug];

              if (!post) {
                return null;
              }

              return (
                <Link
                  key={postSlug}
                  to={`/resources-v3/${postSlug}`}
                  style={{ textDecoration: "none" }}
                >
                  <ListGroupItem
                    className={`${styles.navRow} ${styles.navPostItem}`}
                    style={{
                      paddingLeft: NAV_ITEM_BASE_PADDING_PX + postIndentPx,
                    }}
                    active={selectedPostSlug === postSlug}
                  >
                    {post.title}
                  </ListGroupItem>
                </Link>
              );
            })}
          </ListGroup>
        </>
      </Panel.Collapse>
    </Panel>
  );
}
