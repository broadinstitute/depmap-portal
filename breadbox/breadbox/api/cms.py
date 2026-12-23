from typing import List, Union

from fastapi import APIRouter, Depends
from pydantic import ValidationError

from breadbox.api.dependencies import get_admin_user, get_db_with_user, get_user
from breadbox.crud import cms as cms_crud
from breadbox.db.session import SessionWithUser
from breadbox.schemas.cms import (
    CMSMenu2,
    CMSMenuNamesOut,
    MenuIn,
    MenuOut,
    PostIn,
    PostOut,
    PostSummaryOut,
)
from breadbox.db.util import transaction
from breadbox.schemas.custom_http_exception import UserError

router = APIRouter(prefix="/cms", tags=["cms"])


@router.get("/menu", operation_id="get_cms_menu", response_model=List[MenuOut])
def get_menu(
    db: SessionWithUser = Depends(get_db_with_user), user: str = Depends(get_user),
):
    return cms_crud.get_menu(db)


@router.post("/menu", operation_id="set_cms_menu", response_model=List[MenuOut])
def set_menu(
    body: List[MenuIn],
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_admin_user),
):
    with transaction(db):
        return cms_crud.set_menu(db, body)


@router.get(
    "/menu-v2", operation_id="get_cms_menu_names_v2", response_model=CMSMenuNamesOut
)
def get_menu_names_v2(
    db: SessionWithUser = Depends(get_db_with_user), user: str = Depends(get_user),
):
    return cms_crud.get_menu_names_v2(db)


# NOTE: The v2 menu endpoints below deliberately type their body/response as a
# plain `dict` instead of `CMSMenu2`. CMSMenu2 contains CMSNode, which is a
# recursive type (CMSNode.children is a list of CMSNode). FastAPI emits separate
# "CMSNode-Input"/"CMSNode-Output" schemas for it, and the OpenAPI client
# generator (openapi-python-client) fails to parse the recursive "-Output"
# schema, which causes the 200 response to be silently dropped from the
# generated client (so `parsed` is always None). Instead, we validate and
# serialize with pydantic by hand inside the endpoint. The shape of the dict is
# that of CMSMenu2.
@router.get("/menu-v2/{name}", operation_id="get_cms_menu_v2")
def get_menu_v2(
    name: str,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_user),
) -> dict:
    return cms_crud.get_menu_v2(db, name).model_dump()


@router.put("/menu-v2/{name}", operation_id="set_cms_menu_v2")
def set_menu_v2(
    name: str,
    body: dict,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_admin_user),
) -> dict:
    """
    Create the named menu, replacing any existing menu with the same name.
    The body must have the shape of CMSMenu2 (see note above).
    """
    try:
        menu = CMSMenu2.model_validate(body)
    except ValidationError as ex:
        raise UserError(f"Invalid menu: {ex}")
    if menu.name != name:
        raise UserError(
            f"Menu name in body ('{menu.name}') does not match name in path ('{name}')"
        )
    with transaction(db):
        result = cms_crud.set_menu_v2(db, menu)
    return result.model_dump()


@router.delete("/menu-v2/{name}", operation_id="delete_cms_menu_v2", status_code=204)
def delete_menu_v2(
    name: str,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_admin_user),
):
    with transaction(db):
        cms_crud.delete_menu_v2(db, name)


@router.get(
    "/posts",
    operation_id="get_cms_posts",
    response_model=List[Union[PostOut, PostSummaryOut]],
)
def get_posts(
    include_content: bool = False,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_user),
):
    return cms_crud.get_posts(db, include_content)


@router.get("/posts/{post_id}", operation_id="get_cms_post", response_model=PostOut)
def get_post(
    post_id: str,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_user),
):
    return cms_crud.get_post(db, post_id)


@router.post("/posts", operation_id="add_cms_post", response_model=PostOut)
def add_post(
    body: PostIn,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_admin_user),
):
    with transaction(db):
        return cms_crud.add_post(db, body)


@router.delete("/posts/{post_id}", operation_id="delete_cms_post", status_code=204)
def delete_post(
    post_id: str,
    db: SessionWithUser = Depends(get_db_with_user),
    user: str = Depends(get_admin_user),
):
    with transaction(db):
        cms_crud.delete_post(db, post_id)
