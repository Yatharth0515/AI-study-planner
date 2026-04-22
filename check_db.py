#!/usr/bin/env python3
"""Check what's currently in the database"""

from database import get_all_users, get_user_plan

try:
    users = get_all_users()
    print(f"\n✓ Total Study Plans in Database: {len(users)}\n")
    
    if users:
        for idx, user in enumerate(users, 1):
            print(f"Plan #{idx}:")
            print(f"  - ID: {user['input_id']}")
            print(f"  - Subjects: {user['subjects']}")
            print(f"  - Difficulty: {user['difficulty']}")
            print(f"  - Date Range: {user['start_date']} to {user['end_date']}")
            print(f"  - Hours/Day: {user['hours_per_day']}")
            print(f"  - Plans Generated: {user['plan_count']}")
            print(f"  - Created: {user['created_at']}\n")
            
            # Get full plan details
            if user['plan_count'] > 0:
                plan = get_user_plan(user['input_id'])
                if plan and plan['plan_output']:
                    print(f"  - Plan Output Preview: {plan['plan_output'][:100]}...\n")
    else:
        print("No study plans found in database yet.\n")
        
except Exception as e:
    print(f"✗ Error: {e}")
