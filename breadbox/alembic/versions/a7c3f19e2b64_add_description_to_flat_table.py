"""add description to flat_table

Revision ID: a7c3f19e2b64
Revises: c5d1e8a47b20
Create Date: 2026-12-18 12:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "a7c3f19e2b64"
down_revision = "c5d1e8a47b20"
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table("flat_table", schema=None) as batch_op:
        batch_op.add_column(sa.Column("description", sa.String(), nullable=True))


def downgrade():
    with op.batch_alter_table("flat_table", schema=None) as batch_op:
        batch_op.drop_column("description")
