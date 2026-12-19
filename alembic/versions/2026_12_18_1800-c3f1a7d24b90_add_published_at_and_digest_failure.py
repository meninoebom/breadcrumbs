"""add published_at to theme and the digest_failure table

Revision ID: c3f1a7d24b90
Revises: 598878310987
Create Date: 2026-12-18 18:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "c3f1a7d24b90"
down_revision: Union[str, None] = "598878310987"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("theme", sa.Column("published_at", sa.DateTime(), nullable=True))
    op.execute("UPDATE theme SET published_at = created_at WHERE visibility = 'published'")
    op.create_table(
        "digest_failure",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "digest_type",
            postgresql.ENUM("weekly", "monthly", name="digesttype", create_type=False),
            nullable=False,
        ),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("error", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.UniqueConstraint(
            "period_start", "digest_type", name="uq_digest_failure_period_start_type"
        ),
    )


def downgrade() -> None:
    op.drop_table("digest_failure")
    op.drop_column("theme", "published_at")
