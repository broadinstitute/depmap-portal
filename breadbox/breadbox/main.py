from .startup import create_app, ensure_directories_exist
from .celery_task.utils import create_celery
from .config import get_settings
from breadbox.api.dependencies import get_user
from fastapi import Request, status
from fastapi.exception_handlers import http_exception_handler
from .logging import configure_logging, GCPExceptionReporter
from .telemetry import configure_tracing
from .service.plot_data import PlotDataError
from .api.temp.plot_data import plot_data_error_response

configure_logging()

# Create all the singleton instances
settings = get_settings()
service_name = "breadbox"

configure_tracing(
    service=service_name,
    env_name=settings.breadbox_env,
    project_id=settings.gcp_logging_project_id,
)

ensure_directories_exist(settings)
app = create_app(settings)

# create the celery breadbox used to communicate with the celery queue
celery_app = create_celery()

# it appears we might need celery_app and celery as both are imported?
# come back to this and eliminate one of these at some point.
celery = celery_app

# create the Google Cloud exception reporter class
exception_reporter = GCPExceptionReporter(
    service=service_name,
    env_name=settings.breadbox_env,
    project_id=settings.gcp_logging_project_id,
)

from starlette.exceptions import HTTPException as StarletteHTTPException


@app.exception_handler(StarletteHTTPException)
async def custom_http_exception_handler(request: Request, exc: StarletteHTTPException):
    if (exception_reporter.disabled is False) and (500 <= exc.status_code < 600):
        exception_reporter.report(request, exc.status_code, get_user(request))

    return await http_exception_handler(request, exc)


@app.exception_handler(Exception)
async def custom_exception_handler(request: Request, exc: Exception):
    exception_reporter.report(
        request, status.HTTP_500_INTERNAL_SERVER_ERROR, get_user(request)
    )
    raise exc


# Same idea as the StarletteHTTPException handler above: report the 500s from POST
# /temp/plot-data (child crashed, garbage on stdout, node missing, ...) and then answer with
# the endpoint's normal error body.


@app.exception_handler(PlotDataError)
async def custom_plot_data_error_handler(request: Request, exc: PlotDataError):
    if (exception_reporter.disabled is False) and exc.status_code == 500:
        exception_reporter.report(request, exc.status_code, get_user(request))

    return plot_data_error_response(exc)
