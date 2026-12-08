import uuid
from datetime import datetime
from typing import List, Optional

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from breadbox.db.base_class import Base


class CmsPost(Base):
    __tablename__ = "cms_post"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    slug: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, server_default=func.now()
    )
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class CmsMenu(Base):
    __tablename__ = "cms_menu"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    slug: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    parent_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("cms_menu.id", ondelete="CASCADE"), nullable=True
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)

    children: Mapped[List["CmsMenu"]] = relationship(
        "CmsMenu",
        back_populates="parent",
        order_by="CmsMenu.order_index",
        cascade="all, delete-orphan",
    )
    parent: Mapped[Optional["CmsMenu"]] = relationship(
        "CmsMenu", back_populates="children", remote_side=[id]
    )
    post_links: Mapped[List["CmsMenuPost"]] = relationship(
        "CmsMenuPost", order_by="CmsMenuPost.order_index", cascade="all, delete-orphan",
    )


class CmsMenuPost(Base):
    __tablename__ = "cms_menu_post"

    menu_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cms_menu.id", ondelete="CASCADE"), primary_key=True,
    )
    post_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cms_post.id", ondelete="CASCADE"), primary_key=True,
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)

    post: Mapped["CmsPost"] = relationship("CmsPost")


class CMSMenu2(Base):
    """
    Second attempt at modeling CMS menus. (The first attempt uses CmsMenu and CmsMenuPost. Drop those later.)
    Primary changes:
    - We may have multiple menus, so each menu gets a name.
    - Each menu consists of a set of menu nodes which represent a tree. There is no longer a distinction
      between "folders" and "posts". Any node may have children, and any node may optionally link to a
      post. The original model made it impossible to interleave folders with posts.
    """

    __tablename__ = "cms_menu_2"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    name: Mapped[str] = mapped_column(String, nullable=False, unique=True)

    # all nodes within this menu. That is, a flattened list of all descendants regardless of depth. This is done this way so we have a
    # simple/quick way of retrieving all nodes without executing a recursive query. The assembly of the nodes into
    # a tree is done in memory after retrieval
    nodes: Mapped[List["CMSMenuNode"]] = relationship(
        "CMSMenuNode", back_populates="menu", cascade="all, delete-orphan",
    )


class CMSMenuNode(Base):
    __tablename__ = "cms_menu_node"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    slug: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)

    # If populated, this node has a post associated with it whose slug matches this node's slug
    # No ondelete: deleting a post that a menu node still references is an error.
    post_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("cms_post.id"), nullable=True
    )
    post: Mapped[Optional[CmsPost]] = relationship("CmsPost")

    # the menu that owns this node
    menu_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("cms_menu_2.id", ondelete="CASCADE"),
    )
    menu: Mapped["CMSMenu2"] = relationship("CMSMenu2", back_populates="nodes")

    # if null, this is a top-level node
    parent_id: Mapped[Optional[str]] = mapped_column(
        String(36),
        ForeignKey(
            "cms_menu_node.id",
            ondelete="CASCADE",
            deferrable=True,
            initially="DEFERRED",
        ),
        nullable=True,
    )
    children: Mapped[List["CMSMenuNode"]] = relationship(
        "CMSMenuNode", back_populates="parent", cascade="all, delete-orphan",
    )
    parent: Mapped[Optional["CMSMenuNode"]] = relationship(
        "CMSMenuNode", back_populates="children", remote_side=[id]
    )

    # sort position among siblings (nodes with the same parent_id)
    order_index: Mapped[int] = mapped_column(Integer, nullable=False)
