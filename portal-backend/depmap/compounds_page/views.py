from flask import Blueprint, render_template

blueprint = Blueprint(
    "compounds_page", __name__, url_prefix="/compounds", static_folder="../static"
)


@blueprint.route("/")
def index():
    return render_template("compounds_page/index.html")
