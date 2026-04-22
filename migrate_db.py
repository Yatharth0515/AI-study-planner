import psycopg
from database import DB_CONFIG


def migrate_user_inputs_table():
    """Ensure the user_inputs table has the expected schema for app upgrades."""
    conn = psycopg.connect(**DB_CONFIG)
    cursor = conn.cursor()

    try:
        cursor.execute("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='user_inputs' AND column_name='user_id'")
        exists = cursor.fetchone() is not None

        if not exists:
            print('Migrating database: adding user_id column to user_inputs...')
            cursor.execute('ALTER TABLE user_inputs ADD COLUMN user_id INTEGER')
            conn.commit()
            print('✓ user_id column added successfully.')
        else:
            print('No migration needed: user_id column already exists on user_inputs.')

        cursor.execute("SELECT tc.constraint_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name WHERE tc.table_schema='public' AND tc.table_name='user_inputs' AND tc.constraint_type='FOREIGN KEY' AND kcu.column_name='user_id'")
        fk_exists = cursor.fetchone() is not None

        if not fk_exists:
            print('Migrating database: adding foreign key constraint for user_inputs.user_id...')
            cursor.execute('ALTER TABLE user_inputs ADD CONSTRAINT fk_user_inputs_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE')
            conn.commit()
            print('✓ Foreign key constraint added successfully.')
        else:
            print('No migration needed: foreign key constraint for user_inputs.user_id already exists.')
    except psycopg.Error as e:
        print(f'✗ Migration failed: {e}')
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


if __name__ == '__main__':
    migrate_user_inputs_table()
