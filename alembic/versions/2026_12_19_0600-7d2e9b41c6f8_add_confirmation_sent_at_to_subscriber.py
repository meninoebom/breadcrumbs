"""add confirmation_sent_at to subscriber

Revision ID: 7d2e9b41c6f8
Revises: c3f1a7d24b90
Create Date: 2026-12-19 06:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "7d2e9b41c6f8"
down_revision: Union[str, None] = "c3f1a7d24b90"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("subscriber", sa.Column("confirmation_sent_at", sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column("subscriber", "confirmation_sent_at")
