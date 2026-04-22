import psycopg
from psycopg import sql
from datetime import datetime

# PostgreSQL connection configuration
DB_CONFIG = {
    'host': 'localhost',
    'dbname': 'study_planner_db',  # psycopg v3 uses 'dbname' instead of 'database'
    'user': 'postgres',
    'password': 'yatharth1505',  # Replace with your PostgreSQL password
    'port': 5432
}

def get_connection():
    """Create and return a PostgreSQL database connection."""
    try:
        conn = psycopg.connect(**DB_CONFIG)
        return conn
    except psycopg.Error as e:
        print(f"Error connecting to PostgreSQL: {e}")
        raise

def init_database():
    """Initialize the database and create tables if they don't exist."""
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        # Create users table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                full_name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # Create user_inputs table with a nullable user_id initially for compatibility
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS user_inputs (
                id SERIAL PRIMARY KEY,
                user_id INTEGER,
                subjects TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                start_date TEXT NOT NULL,
                end_date TEXT NOT NULL,
                hours_per_day REAL NOT NULL,
                description TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # Ensure legacy databases receive the new user_id column
        cursor.execute('ALTER TABLE user_inputs ADD COLUMN IF NOT EXISTS user_id INTEGER')

        # Create study_plans table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS study_plans (
                id SERIAL PRIMARY KEY,
                user_input_id INTEGER NOT NULL,
                plan_output TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_input_id) REFERENCES user_inputs(id) ON DELETE CASCADE
            )
        ''')

        # Add foreign key constraint for user_inputs.user_id if missing
        cursor.execute('''
            SELECT tc.constraint_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu
              ON tc.constraint_name = kcu.constraint_name
            WHERE tc.table_schema = 'public'
              AND tc.table_name = 'user_inputs'
              AND tc.constraint_type = 'FOREIGN KEY'
              AND kcu.column_name = 'user_id'
        ''')
        if not cursor.fetchone():
            cursor.execute('ALTER TABLE user_inputs ADD CONSTRAINT fk_user_inputs_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE')

        conn.commit()
        print("✓ Database tables initialized successfully")
    except psycopg.Error as e:
        print(f"Error initializing database: {e}")
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()

def save_user_input(data):
    """Save user input parameters to the database and return the input ID."""
    init_database()
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        user_id = data.get('user_id', None)  # user_id is optional for backward compatibility
        
        cursor.execute('''
            INSERT INTO user_inputs (user_id, subjects, difficulty, start_date, end_date, hours_per_day, description)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        ''', (
            user_id,
            data['subjects'],
            data['difficulty'],
            data['start_date'],
            data['end_date'],
            data['hours_per_day'],
            data.get('description', '')
        ))
        
        user_input_id = cursor.fetchone()[0]
        conn.commit()
        return user_input_id
    except psycopg.Error as e:
        print(f"Error saving user input: {e}")
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()

def save_study_plan(user_input_id, plan_output):
    """Save the generated study plan to the database."""
    init_database()
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        # Save the complete plan output (entire response from AI)
        cursor.execute('''
            INSERT INTO study_plans (user_input_id, plan_output)
            VALUES (%s, %s)
            RETURNING id
        ''', (user_input_id, plan_output))
        
        plan_id = cursor.fetchone()[0]
        conn.commit()
        print(f"✓ Full plan output saved to database with ID: {plan_id}")
        print(f"  - Output size: {len(plan_output)} characters")
        return plan_id
    except psycopg.Error as e:
        print(f"Error saving study plan: {e}")
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()

def get_full_plan(plan_id):
    """Retrieve the complete plan output from the database."""
    init_database()
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            SELECT sp.id, sp.user_input_id, sp.plan_output, sp.created_at,
                   ui.subjects, ui.difficulty, ui.start_date, ui.end_date, 
                   ui.hours_per_day, ui.description, ui.created_at
            FROM study_plans sp
            JOIN user_inputs ui ON sp.user_input_id = ui.id
            WHERE sp.id = %s
        ''', (plan_id,))
        
        result = cursor.fetchone()
        
        if result:
            return {
                'plan_id': result[0],
                'user_input_id': result[1],
                'plan_output': result[2],
                'plan_created_at': result[3],
                'user_subjects': result[4],
                'user_difficulty': result[5],
                'user_start_date': result[6],
                'user_end_date': result[7],
                'user_hours_per_day': result[8],
                'user_description': result[9],
                'user_created_at': result[10]
            }
        return None
    except psycopg.Error as e:
        print(f"Error retrieving full plan: {e}")
        raise
    finally:
        cursor.close()
        conn.close()

def get_user_plan(user_input_id):
    """Retrieve a specific user's input and study plan."""
    init_database()
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            SELECT ui.id, ui.subjects, ui.difficulty, ui.start_date, ui.end_date, 
                   ui.hours_per_day, ui.description, ui.created_at, sp.plan_output, sp.created_at
            FROM user_inputs ui
            LEFT JOIN study_plans sp ON ui.id = sp.user_input_id
            WHERE ui.id = %s
        ''', (user_input_id,))
        
        result = cursor.fetchone()
        
        if result:
            return {
                'input_id': result[0],
                'subjects': result[1],
                'difficulty': result[2],
                'start_date': result[3],
                'end_date': result[4],
                'hours_per_day': result[5],
                'description': result[6],
                'input_created_at': result[7],
                'plan_output': result[8],
                'plan_created_at': result[9]
            }
        return None
    except psycopg.Error as e:
        print(f"Error retrieving user plan: {e}")
        raise
    finally:
        cursor.close()
        conn.close()

def get_all_users():
    """Retrieve all study plans with their associated user inputs."""
    init_database()
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            SELECT sp.id, sp.user_input_id, sp.plan_output, sp.created_at,
                   ui.subjects, ui.difficulty, ui.start_date, ui.end_date, ui.hours_per_day
            FROM study_plans sp
            JOIN user_inputs ui ON sp.user_input_id = ui.id
            ORDER BY sp.created_at DESC
        ''')
        
        results = cursor.fetchall()
        
        plans = []
        for row in results:
            plans.append({
                'id': row[0],
                'plan_id': row[0],  # Also include as plan_id for convenience
                'user_input_id': row[1],
                'plan_output': row[2],
                'created_at': row[3].isoformat() if hasattr(row[3], 'isoformat') else str(row[3]),
                'user_input': {
                    'subjects': row[4],
                    'difficulty': row[5],
                    'start_date': row[6],
                    'end_date': row[7],
                    'hours_per_day': row[8]
                }
            })
        
        return plans
    except psycopg.Error as e:
        print(f"Error retrieving study plans: {e}")
        raise
    finally:
        cursor.close()
        conn.close()


def delete_user_input(user_input_id):
    """Delete a user input and associated study plans."""
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('DELETE FROM user_inputs WHERE id = %s', (user_input_id,))
        conn.commit()
        print(f"✓ User input {user_input_id} deleted successfully")
    except psycopg.Error as e:
        print(f"Error deleting user input: {e}")
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


# ═══════════════════════════════════════════════════════
# AUTHENTICATION FUNCTIONS
# ═══════════════════════════════════════════════════════

def create_user(email, password_hash, full_name):
    """Create a new user in the database."""
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            INSERT INTO users (email, password, full_name)
            VALUES (%s, %s, %s)
            RETURNING id, email, full_name, created_at
        ''', (email, password_hash, full_name))
        
        result = cursor.fetchone()
        conn.commit()
        
        return {
            'id': result[0],
            'email': result[1],
            'full_name': result[2],
            'created_at': result[3].isoformat() if hasattr(result[3], 'isoformat') else str(result[3])
        }
    except psycopg.Error as e:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


def get_user_by_email(email):
    """Retrieve a user by email."""
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            SELECT id, email, password, full_name, created_at
            FROM users WHERE email = %s
        ''', (email,))
        
        result = cursor.fetchone()
        if result:
            return {
                'id': result[0],
                'email': result[1],
                'password': result[2],
                'full_name': result[3],
                'created_at': result[4].isoformat() if hasattr(result[4], 'isoformat') else str(result[4])
            }
        return None
    except psycopg.Error as e:
        print(f"Error retrieving user: {e}")
        raise
    finally:
        cursor.close()
        conn.close()


def get_user_by_id(user_id):
    """Retrieve a user by ID."""
    conn = get_connection()
    cursor = conn.cursor()
    
    try:
        cursor.execute('''
            SELECT id, email, full_name, created_at
            FROM users WHERE id = %s
        ''', (user_id,))
        
        result = cursor.fetchone()
        if result:
            return {
                'id': result[0],
                'email': result[1],
                'full_name': result[2],
                'created_at': result[3].isoformat() if hasattr(result[3], 'isoformat') else str(result[3])
            }
        return None
    except psycopg.Error as e:
        print(f"Error retrieving user: {e}")
        raise
    finally:
        cursor.close()
        conn.close()

