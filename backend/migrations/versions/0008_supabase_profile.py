"""Track the one-time import of Supabase school affiliation."""

from alembic import op
import sqlalchemy as sa

revision = "0008_supabase_profile"
down_revision = "0007_supabase_identity"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("supabase_profile_imported", sa.Boolean(), nullable=False, server_default=sa.text("0")))


def downgrade():
    op.drop_column("users", "supabase_profile_imported")
