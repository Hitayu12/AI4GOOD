"""Link verified Supabase identities to stable application accounts."""

from alembic import op
import sqlalchemy as sa

revision = "0007_supabase_identity"
down_revision = "0006_school_affiliation"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("supabase_user_id", sa.String(36), nullable=True))
    op.execute("UPDATE users SET supabase_user_id = id WHERE password_hash = '!supabase'")
    op.create_index("ix_users_supabase_user_id", "users", ["supabase_user_id"], unique=True)


def downgrade():
    op.drop_index("ix_users_supabase_user_id", table_name="users")
    op.drop_column("users", "supabase_user_id")
