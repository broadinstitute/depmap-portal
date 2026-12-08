from sqlalchemy import select

from breadbox.crud import cms as cms_crud
from breadbox.models.cms import CMSMenu2, CMSMenuNode


def _node(slug, order_index, **kwargs):
    return CMSMenuNode(slug=slug, title=slug.title(), order_index=order_index, **kwargs)


def test_build_menu_tree(db):
    menu = CMSMenu2(name="main")
    a = _node("a", 1)
    b = _node("b", 0)
    a1 = _node("a1", 1, parent=a)
    a2 = _node("a2", 0, parent=a)
    menu.nodes.extend([a, b, a1, a2])
    db.add(menu)
    db.commit()
    db.expire_all()

    tree = cms_crud.get_menu_v2(db, "main")

    assert tree.name == "main"
    # roots and children are sorted by order_index
    assert [n.slug for n in tree.nodes] == ["b", "a"]
    assert [n.slug for n in tree.nodes[1].children] == ["a2", "a1"]
    assert tree.nodes[0].children == []
    assert tree.nodes[0].has_post is False


def test_delete_menu_cascades_to_nodes(db):
    menu = CMSMenu2(name="main")
    root = _node("root", 0)
    child = _node("child", 0, parent=root)
    menu.nodes.extend([root, child])
    db.add(menu)
    db.commit()

    db.delete(menu)
    db.commit()

    assert db.execute(select(CMSMenuNode)).scalars().all() == []
    assert db.execute(select(CMSMenu2)).scalars().all() == []
