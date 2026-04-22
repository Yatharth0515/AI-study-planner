from database import init_database, get_all_users, save_user_input

try:
    init_database()
    print("✓ Connected to PostgreSQL successfully!")
    
    # Test saving data
    test_data = {
        "subjects": "Math, Physics",
        "difficulty": "Hard",
        "start_date": "2026-04-15",
        "end_date": "2026-05-15",
        "hours_per_day": 4,
        "description": "Exam prep"
    }
    user_id = save_user_input(test_data)
    print(f"✓ User saved with ID: {user_id}")
    
    users = get_all_users()
    print(f"✓ Found {len(users)} users in database")
    
except Exception as e:
    print(f"✗ Error: {e}")
