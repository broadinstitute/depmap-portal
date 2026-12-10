from datetime import date
from typing import Callable, List, Optional, Annotated
from logging import getLogger
from uuid import UUID
from breadbox.service.gcs import get_signed_key_generator
from fastapi import APIRouter, Depends, HTTPException, Request, Response, Body, Query

from breadbox.api.dependencies import get_db_with_user, get_admin_user
from breadbox.db.session import SessionWithUser
from breadbox.db.util import transaction
from breadbox.schemas.custom_http_exception import UserError

from ..crud import release_version as release_version_crud
from ..models.release_version import ReleaseFile, ReleaseVersion
from ..schemas.release_version import (
    ReleaseFileResponse,
    ReleaseVersionResponse,
    CreateReleaseVersionParams,
)

router = APIRouter(prefix="/release-versions", tags=["release-versions"])
log = getLogger(__name__)


def serialize_release_file(
    release_file: ReleaseFile,
    signed_url_generator: Callable[[str, int], str],
    expiration_minutes: int = 60,
) -> ReleaseFileResponse:
    signed_url = (
        signed_url_generator(release_file.bucket_url, expiration_minutes)
        if release_file.bucket_url
        else None
    )

    return ReleaseFileResponse.model_validate(
        {
            "file_name": release_file.file_name,
            "tags": release_file.tags,
            "is_main_file": release_file.is_main_file,
            "signed_url": signed_url,
        }
    )


def _get_required_release_version(
    db: SessionWithUser, release_version_id: str, include_files: bool = False
) -> ReleaseVersion:
    """Helper to fetch a release_version or raise 404"""
    release_version = release_version_crud.get_release_version(
        db=db, release_version_id=release_version_id, include_files=include_files
    )
    if release_version is None:
        raise HTTPException(
            status_code=404,
            detail=f"Release version with id {release_version_id} not found",
        )
    return release_version


@router.get(
    "/",
    operation_id="get_release_versions",
    response_model=List[ReleaseVersionResponse],
)
def get_release_versions(
    release_name: Optional[str] = Query(
        None, description="Filter by general release name (e.g. Depmap Public)"
    ),
    tag: Optional[str] = Query(None, description="Filter by file tag (e.g. 'crispr')"),
    start_date: Optional[date] = Query(
        None, description="Filter releases published on or after this date (YYYY-MM-DD)"
    ),
    end_date: Optional[date] = Query(
        None,
        description="Filter releases published on or before this date (YYYY-MM-DD)",
    ),
    include_files: bool = Query(
        False,
        description="If true, includes the list of files for each release in the response.",
    ),
    db: SessionWithUser = Depends(get_db_with_user),
):
    """
    Get a list of available release versions, filtered by metadata or date ranges.
    """
    return release_version_crud.get_release_versions(
        db,
        release_name=release_name,
        tag=tag,
        start_date=start_date,
        end_date=end_date,
        include_files=include_files,
    )


@router.get(
    "/{release_version_id}",
    operation_id="get_release_version",
    response_model=ReleaseVersionResponse,
)
def get_release_version(
    release_version_id: str,
    response: Response,
    request: Request,
    signed_url_generator: Annotated[
        Callable[[str, int], str], Depends(get_signed_key_generator)
    ],
    include_files: bool = Query(
        True,
        description="If false, leaves off the list of files for each release in the response.",
    ),
    db: SessionWithUser = Depends(get_db_with_user),
):
    """
    Get full metadata for a specific release version.
    Includes ETag support via content_hash.
    """
    if_none_match = request.headers.get("If-None-Match")
    release_version = _get_required_release_version(
        db=db, release_version_id=release_version_id, include_files=include_files
    )

    if release_version is None:
        raise HTTPException(status_code=404, detail="Release version not found")

    files_response = (
        [
            serialize_release_file(
                release_file=f, signed_url_generator=signed_url_generator
            )
            for f in release_version.files
        ]
        if include_files
        else []
    )

    # ETag / 304 logic
    etag = f'"{release_version.content_hash}"'
    if if_none_match == etag:
        return Response(status_code=304)

    response.headers["ETag"] = etag
    return ReleaseVersionResponse(
        id=UUID(str(release_version.id)),
        version_name=release_version.version_name,
        release_name=release_version.release_name,
        content_hash=release_version.content_hash,
        version_date=release_version.version_date,
        description=release_version.description,
        citation=release_version.citation,
        funding=release_version.funding,
        terms=release_version.terms,
        files=files_response,
        release_pipelines=[],
    )


@router.post(
    "/", operation_id="create_release_version", response_model=ReleaseVersionResponse,
)
def create_release_version(
    params: Annotated[CreateReleaseVersionParams, Body()],
    signed_url_generator: Annotated[
        Callable[[str, int], str], Depends(get_signed_key_generator)
    ],
    db: SessionWithUser = Depends(get_db_with_user),
    admin_user: str = Depends(get_admin_user),
):
    """
    Register a new release version and its associated files/pipelines.
    This is typically called by the data loader.
    """
    # Check for existing version/release name combo - must be unique
    existing = release_version_crud.get_release_version_by_release_name_and_version(
        db, params.release_name, params.version_name
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Release '{params.release_name}' version '{params.version_name}' already exists.",
        )

    try:
        with transaction(db):
            new_release_version = release_version_crud.create_release_version(
                db, params
            )
            files_response = [
                serialize_release_file(
                    release_file=f, signed_url_generator=signed_url_generator
                )
                for f in new_release_version.files
            ]

            return ReleaseVersionResponse.model_validate(
                new_release_version
            ).model_copy(update={"files": files_response})
    except Exception as e:
        raise UserError(f"Failed to create release version: {str(e)}")


@router.delete(
    "/{release_version_id}", operation_id="delete_release_version",
)
def delete_release_version(
    release_version_id: str,
    db: SessionWithUser = Depends(get_db_with_user),
    admin_user: str = Depends(get_admin_user),
):
    """
    Delete a release version. Associated files and pipelines will be 
    deleted automatically via cascade.
    """
    release = _get_required_release_version(
        db=db, release_version_id=release_version_id
    )

    with transaction(db):
        release_version_crud.delete_release_version(db, release)
        return {
            "message": f"Release version {release_version_id} deleted successfully."
        }
