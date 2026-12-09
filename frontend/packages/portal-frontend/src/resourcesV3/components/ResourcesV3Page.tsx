import * as React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanelGroup } from "react-bootstrap";
import { Link, useLocation, useParams } from "react-router-dom";
import { Markdown, Spinner } from "@depmap/common-components";
import { breadboxAPI, cached } from "@depmap/api";
import { CmsMenu, CmsPost, CmsPostSummary } from "@depmap/types";
import styles from "src/resourcesV3/styles/ResourcesV3Page.scss";
import { findMenuBySlug } from "src/resourcesV3/utils/menuTree";
import MenuTreeNode from "./MenuTreeNode";

export default function ResourcesV3Page() {
  const { postSlug } = useParams<{ postSlug?: string }>();
  const selectedPostSlug = postSlug || null;

  const [menus, setMenus] = useState<CmsMenu[] | null>(null);
  const [postSummaries, setPostSummaries] = useState<CmsPostSummary[] | null>(
    null
  );
  const [error, setError] = useState(false);
  const [postCache, setPostCache] = useState<Record<string, CmsPost>>({});
  const [selectedPostContentLoading, setSelectedPostContentLoading] = useState(
    false
  );

  useEffect(() => {
    (async () => {
      try {
        const [menuData, postSummaryData] = await Promise.all([
          cached(breadboxAPI).getCmsMenu(),
          cached(breadboxAPI).getCmsPosts(),
        ]);
        setMenus(menuData);
        setPostSummaries(postSummaryData);
      } catch (e) {
        window.console.error(e);
        setError(true);
      }
    })();
  }, []);

  const slugToPostSummary = useMemo(() => {
    const map: Record<string, CmsPostSummary> = {};
    (postSummaries || []).forEach((post) => {
      map[post.slug] = post;
    });
    return map;
  }, [postSummaries]);

  const selectedPostSummary = selectedPostSlug
    ? slugToPostSummary[selectedPostSlug]
    : undefined;

  // URLs share one namespace: a slug is a post if one exists, else a category.
  const selectedMenu =
    selectedPostSlug && !selectedPostSummary && menus
      ? findMenuBySlug(menus, selectedPostSlug)
      : undefined;

  useEffect(() => {
    if (!selectedPostSummary || postCache[selectedPostSummary.id]) {
      return;
    }

    let isCurrent = true;
    setSelectedPostContentLoading(true);

    (async () => {
      try {
        const post = await cached(breadboxAPI).getCmsPost(
          selectedPostSummary.id
        );

        if (isCurrent) {
          setPostCache((prev) => ({ ...prev, [post.id]: post }));
        }
      } catch (e) {
        window.console.error(e);
        if (isCurrent) {
          setError(true);
        }
      } finally {
        if (isCurrent) {
          setSelectedPostContentLoading(false);
        }
      }
    })();

    // eslint-disable-next-line consistent-return
    return () => {
      isCurrent = false;
    };
  }, [selectedPostSummary, postCache]);

  const selectedPost = selectedPostSummary
    ? postCache[selectedPostSummary.id]
    : undefined;

  const selectedPostTitle = selectedPostSummary?.title || selectedMenu?.title;

  useEffect(() => {
    if (!selectedPostTitle) {
      return undefined;
    }

    const originalTitle = document.title;
    document.title = selectedPostTitle;

    return () => {
      document.title = originalTitle;
    };
  }, [selectedPostTitle]);

  // <Markdown> is lazy-loaded, so the post's HTML may not be in the DOM yet
  // when the page first renders. The browser's native scroll-to-#anchor would
  // run too early, so we scroll ourselves: once <Markdown> reports it has
  // rendered (onRendered), and whenever the hash changes afterwards.
  const postContentRef = useRef<HTMLDivElement>(null);
  const hash = useLocation().hash;

  const scrollToHash = useCallback(() => {
    const container = postContentRef.current;

    if (!container || !hash || hash === "#") {
      return;
    }

    let id = hash.slice(1);

    try {
      id = decodeURIComponent(id);
    } catch (e) {
      // Malformed escape sequence; use the raw value.
    }

    container.querySelector(`[id="${CSS.escape(id)}"]`)?.scrollIntoView();
  }, [hash]);

  useEffect(() => {
    scrollToHash();
  }, [scrollToHash]);

  if (error) {
    return (
      <div className={`container ${styles.ResourcesV3PageContainer}`}>
        <p>Sorry, there was a problem loading resources.</p>
      </div>
    );
  }

  if (!menus || !postSummaries) {
    return <Spinner />;
  }

  return (
    <div className={`container ${styles.ResourcesV3PageContainer}`}>
      <div className={styles.resourcesPageHeader}>
        <h1>DepMap Resources</h1>
        <h3>
          Browse resource categories for information and frequently asked
          questions
        </h3>
      </div>

      <div className="row">
        <section className={`col-md-3 ${styles.postsNavList}`}>
          <PanelGroup>
            {menus.map((menu) => (
              <MenuTreeNode
                key={menu.slug}
                menu={menu}
                slugToPostSummary={slugToPostSummary}
                selectedPostSlug={selectedPostSummary ? selectedPostSlug : null}
                selectedMenuSlug={selectedMenu ? selectedMenu.slug : null}
              />
            ))}
          </PanelGroup>
        </section>
        <section className={`col-md-9 ${styles.postContentContainer}`}>
          {selectedMenu && (
            <div className={styles.postContent}>
              <h1 className={styles.postTitle}>{selectedMenu.title}</h1>
              <ul className={styles.categoryLinks}>
                {selectedMenu.child_menus.map((child) => (
                  <li key={`menu-${child.slug}`}>
                    <Link to={`/resources-v3/${child.slug}`}>
                      {child.title}
                    </Link>
                  </li>
                ))}
                {selectedMenu.posts.map((slug) => {
                  const post = slugToPostSummary[slug];

                  return post ? (
                    <li key={`post-${slug}`}>
                      <Link to={`/resources-v3/${slug}`}>{post.title}</Link>
                    </li>
                  ) : null;
                })}
              </ul>
            </div>
          )}
          {selectedPostSummary && (
            <div className={styles.postContent} ref={postContentRef}>
              <h1 className={styles.postTitle}>{selectedPostSummary.title}</h1>
              {selectedPostSummary.updated_at && (
                <div className={styles.postDate}>
                  <p>
                    Updated:{" "}
                    {new Date(
                      selectedPostSummary.updated_at
                    ).toLocaleDateString("en-US", {
                      month: "2-digit",
                      day: "2-digit",
                      year: "numeric",
                    })}
                  </p>
                </div>
              )}
              {selectedPost ? (
                <Markdown onRendered={scrollToHash}>
                  {selectedPost.content}
                </Markdown>
              ) : (
                selectedPostContentLoading && <Spinner />
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
