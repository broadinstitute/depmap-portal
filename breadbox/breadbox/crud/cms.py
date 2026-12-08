import uuid
from collections import defaultdict
from typing import List, Optional, Union

from sqlalchemy.orm import Session

from breadbox.models.cms import CMSMenu2, CMSMenuNode, CmsMenu, CmsMenuPost, CmsPost
from breadbox.schemas.cms import (
    CMSMenu2 as CMSMenu2Schema,
    CMSMenuNamesOut,
    CMSNode,
    MenuIn,
    MenuOut,
    PostIn,
    PostOut,
    PostSummaryOut,
)
from breadbox.schemas.custom_http_exception import ResourceNotFoundError, UserError


def _build_menu_out(menu: CmsMenu) -> MenuOut:
    posts = [link.post.slug for link in menu.post_links]
    child_menus = [_build_menu_out(child) for child in menu.children]
    return MenuOut(
        slug=menu.slug, title=menu.title, child_menus=child_menus, posts=posts
    )


def get_menu(db: Session) -> List[MenuOut]:
    roots = (
        db.query(CmsMenu)
        .filter(CmsMenu.parent_id == None)
        .order_by(CmsMenu.order_index)
        .all()
    )
    return [_build_menu_out(root) for root in roots]


def _insert_menu_nodes(
    db: Session, items: List[MenuIn], parent_id: Optional[str], post_slug_to_id: dict,
) -> None:
    for order_index, item in enumerate(items):
        node = CmsMenu(
            slug=item.slug,
            title=item.title,
            parent_id=parent_id,
            order_index=order_index,
        )
        db.add(node)
        db.flush()  # get node.id

        for post_order, slug in enumerate(item.posts):
            post_id = post_slug_to_id.get(slug)
            if post_id is not None:
                link = CmsMenuPost(
                    menu_id=node.id, post_id=post_id, order_index=post_order
                )
                db.add(link)

        _insert_menu_nodes(db, item.child_menus, node.id, post_slug_to_id)


def set_menu(db: Session, menu_data: List[MenuIn]) -> List[MenuOut]:
    # Delete all existing menu rows (cascade handles children and post_links)
    db.query(CmsMenu).filter(CmsMenu.parent_id == None).delete(
        synchronize_session=False
    )

    # Build slug→id map for posts
    posts = db.query(CmsPost).all()
    post_slug_to_id = {p.slug: p.id for p in posts}

    _insert_menu_nodes(db, menu_data, None, post_slug_to_id)
    db.flush()

    return get_menu(db)


def get_posts(
    db: Session, include_content: bool
) -> List[Union[PostOut, PostSummaryOut]]:
    posts = db.query(CmsPost).all()
    if include_content:
        return [PostOut.model_validate(p) for p in posts]
    else:
        return [PostSummaryOut.model_validate(p) for p in posts]


def get_post(db: Session, post_id: str) -> PostOut:
    post = db.query(CmsPost).filter(CmsPost.id == post_id).first()
    if post is None:
        raise ResourceNotFoundError(f"Post '{post_id}' not found")
    return PostOut.model_validate(post)


def add_post(db: Session, data: PostIn) -> PostOut:
    # Posts are immutable: if a post with the same slug already exists,
    # delete it before inserting the new one rather than mutating it in place.
    existing = db.query(CmsPost).filter(CmsPost.slug == data.slug).first()
    if existing is not None:
        db.delete(existing)
        db.flush()

    post = CmsPost(
        id=str(uuid.uuid4()),
        slug=data.slug,
        title=data.title,
        content=data.content,
        content_hash=data.content_hash,
    )
    if data.created_at is not None:
        post.created_at = data.created_at
    if data.updated_at is not None:
        post.updated_at = data.updated_at

    db.add(post)
    db.flush()
    db.refresh(post)
    return PostOut.model_validate(post)


def delete_post(db: Session, post_id: str) -> None:
    post = db.query(CmsPost).filter(CmsPost.id == post_id).first()
    if post is None:
        raise ResourceNotFoundError(f"Post '{post_id}' not found")
    db.delete(post)
    db.flush()


def _build_menu_tree_v2(menu: CMSMenu2) -> CMSMenu2Schema:
    """Assemble the menu's flat list of nodes into a tree, in memory (no per-node queries)."""
    by_parent_id = defaultdict(list)
    for node in menu.nodes:
        by_parent_id[node.parent_id].append(node)

    def build(node: CMSMenuNode) -> CMSNode:
        children = sorted(by_parent_id[node.id], key=lambda c: c.order_index)
        return CMSNode(
            slug=node.slug,
            title=node.title,
            has_post=node.post_id is not None,
            children=[build(c) for c in children],
        )

    roots = sorted(by_parent_id[None], key=lambda c: c.order_index)
    return CMSMenu2Schema(name=menu.name, nodes=[build(r) for r in roots])


def get_menu_names_v2(db: Session) -> CMSMenuNamesOut:
    names = [name for (name,) in db.query(CMSMenu2.name).order_by(CMSMenu2.name)]
    return CMSMenuNamesOut(menu_names=names)


def get_menu_v2(db: Session, name: str) -> CMSMenu2Schema:
    menu = db.query(CMSMenu2).filter(CMSMenu2.name == name).one_or_none()
    if menu is None:
        raise ResourceNotFoundError(f"Menu '{name}' not found")
    return _build_menu_tree_v2(menu)


def _insert_nodes_v2(
    db: Session,
    menu_id: str,
    items: List[CMSNode],
    parent_id: Optional[str],
    post_slug_to_id: dict,
) -> None:
    for order_index, item in enumerate(items):
        post_id = None
        if item.has_post:
            post_id = post_slug_to_id.get(item.slug)
            if post_id is None:
                raise UserError(
                    f"Menu node '{item.slug}' has has_post=true but no post with that slug exists"
                )
        node = CMSMenuNode(
            slug=item.slug,
            title=item.title,
            post_id=post_id,
            menu_id=menu_id,
            parent_id=parent_id,
            order_index=order_index,
        )
        db.add(node)
        db.flush()  # get node.id
        _insert_nodes_v2(db, menu_id, item.children, node.id, post_slug_to_id)


def set_menu_v2(db: Session, menu_data: CMSMenu2Schema) -> CMSMenu2Schema:
    """Create the menu with the given name, replacing it if it already exists."""
    existing = db.query(CMSMenu2).filter(CMSMenu2.name == menu_data.name).one_or_none()
    if existing is not None:
        db.delete(existing)
        db.flush()

    menu = CMSMenu2(name=menu_data.name)
    db.add(menu)
    db.flush()  # get menu.id

    post_slug_to_id = {p.slug: p.id for p in db.query(CmsPost).all()}
    _insert_nodes_v2(db, menu.id, menu_data.nodes, None, post_slug_to_id)
    db.flush()
    db.refresh(menu)

    return _build_menu_tree_v2(menu)


def delete_menu_v2(db: Session, name: str) -> None:
    menu = db.query(CMSMenu2).filter(CMSMenu2.name == name).one_or_none()
    if menu is None:
        raise ResourceNotFoundError(f"Menu '{name}' not found")
    db.delete(menu)
    db.flush()
