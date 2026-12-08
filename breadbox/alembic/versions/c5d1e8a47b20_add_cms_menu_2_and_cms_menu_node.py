"""add cms_menu_2 and cms_menu_node tables

Revision ID: c5d1e8a47b20
Revises: e66dcb54752e
Create Date: 2026-12-08 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "c5d1e8a47b20"
down_revision = "e66dcb54752e"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "cms_menu_2",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_cms_menu_2")),
        sa.UniqueConstraint("name", name=op.f("uq_cms_menu_2_name")),
    )
    op.create_table(
        "cms_menu_node",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("slug", sa.String(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("post_id", sa.String(length=36), nullable=True),
        sa.Column("menu_id", sa.String(length=36), nullable=False),
        sa.Column("parent_id", sa.String(length=36), nullable=True),
        sa.Column("order_index", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["menu_id"],
            ["cms_menu_2.id"],
            name=op.f("fk_cms_menu_node_menu_id_cms_menu_2"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["parent_id"],
            ["cms_menu_node.id"],
            name=op.f("fk_cms_menu_node_parent_id_cms_menu_node"),
            ondelete="CASCADE",
            deferrable=True,
            initially="DEFERRED",
        ),
        sa.ForeignKeyConstraint(
            ["post_id"],
            ["cms_post.id"],
            name=op.f("fk_cms_menu_node_post_id_cms_post"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_cms_menu_node")),
    )


def downgrade():
    op.drop_table("cms_menu_node")
    op.drop_table("cms_menu_2")
