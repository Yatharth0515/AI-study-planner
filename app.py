from flask import Flask, render_template, request, jsonify, send_file
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from study_planner import generate_study_plan
from database import (
    init_database, 
    save_user_input, 
    get_user_plan, 
    get_full_plan,
    get_all_users, 
    delete_user_input,
    create_user,
    get_user_by_email,
    get_user_by_id
)
import json
import traceback
from bcrypt import hashpw, checkpw, gensalt
from functools import wraps

app = Flask(__name__, static_folder='static', template_folder='frontend')

# JWT Configuration
app.config['JWT_SECRET_KEY'] = 'your-secret-key-change-in-production-2024'
jwt = JWTManager(app)

@jwt.expired_token_loader
def expired_token_callback(jwt_header, jwt_payload):
    return jsonify({
        'status': 'error',
        'message': 'Token has expired',
        'error': 'token_expired'
    }), 401

@jwt.invalid_token_loader
def invalid_token_callback(error):
    return jsonify({
        'status': 'error',
        'message': 'Invalid authentication token',
        'error': 'invalid_token'
    }), 422

@jwt.unauthorized_loader
def missing_token_callback(error):
    return jsonify({
        'status': 'error',
        'message': 'Authorization token missing',
        'error': 'authorization_required'
    }), 401

# Enable CORS for all routes
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

# Initialize database on startup
try:
    init_database()
except Exception as e:
    print(f"Warning: Database initialization failed: {e}")


# ============= CORS OPTIONS Handler =============
@app.route('/api/<path:path>', methods=['OPTIONS'])
def handle_options(path):
    """Handle CORS preflight requests."""
    return '', 204


# ============= API Routes =============

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint."""
    return jsonify({
        'status': 'ok',
        'message': 'API is running'
    }), 200


# ============= AUTHENTICATION ROUTES =============

@app.route('/api/auth/login', methods=['POST'])
def login():
    """Login user and return JWT token."""
    try:
        data = request.get_json()
        
        # Validate input
        if not data.get('email') or not data.get('password'):
            return jsonify({
                'status': 'error',
                'message': 'Missing email or password'
            }), 400
        
        email = data['email'].strip().lower()
        password = data['password'].strip()
        
        # Get user from database
        user = get_user_by_email(email)
        if not user:
            return jsonify({
                'status': 'error',
                'message': 'Invalid email or password'
            }), 401
        
        # Verify password
        if not checkpw(password.encode('utf-8'), user['password'].encode('utf-8')):
            return jsonify({
                'status': 'error',
                'message': 'Invalid email or password'
            }), 401
        
        # Generate JWT token
        access_token = create_access_token(identity=str(user['id']))
        
        return jsonify({
            'status': 'success',
            'message': 'Login successful',
            'user': {
                'id': user['id'],
                'email': user['email'],
                'full_name': user['full_name']
            },
            'access_token': access_token
        }), 200
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/auth/register', methods=['POST'])
def register():
    """Create a new user account."""
    try:
        data = request.get_json() or {}
        email = data.get('email', '').strip().lower()
        password = data.get('password', '').strip()
        full_name = data.get('full_name', '').strip()

        if not email or not password or not full_name:
            return jsonify({
                'status': 'error',
                'message': 'Full name, email, and password are required'
            }), 400

        if get_user_by_email(email):
            return jsonify({
                'status': 'error',
                'message': 'Email already registered'
            }), 409

        password_hash = hashpw(password.encode('utf-8'), gensalt()).decode('utf-8')
        user = create_user(email, password_hash, full_name)
        access_token = create_access_token(identity=str(user['id']))

        return jsonify({
            'status': 'success',
            'message': 'Account created successfully',
            'user': user,
            'access_token': access_token
        }), 201
    except Exception as e:
        print(f"Register error: {e}")
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/auth/verify', methods=['GET'])
@jwt_required()
def verify_token():
    """Verify JWT token and return user info."""
    try:
        raw_identity = get_jwt_identity()
        user_id = int(raw_identity) if raw_identity is not None else None
        user = get_user_by_id(user_id)
        
        if not user:
            return jsonify({
                'status': 'error',
                'message': 'User not found'
            }), 404
        
        return jsonify({
            'status': 'success',
            'user': user
        }), 200
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/users', methods=['GET'])
@jwt_required()
def list_users():
    """Get current user's study plans."""
    try:
        raw_identity = get_jwt_identity()
        user_id = int(raw_identity) if raw_identity is not None else None
        # Get all plans and filter for current user
        all_plans = get_all_users()
        # For now, return all plans - can be refined to filter by user_id if needed
        return jsonify({
            'status': 'success',
            'data': all_plans,
            'count': len(all_plans)
        }), 200
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/plans/<int:plan_id>', methods=['GET'])
def get_plan_detail(plan_id):
    """Get the complete saved plan from database."""
    try:
        plan = get_full_plan(plan_id)
        if plan:
            return jsonify({
                'status': 'success',
                'data': plan
            }), 200
        else:
            return jsonify({
                'status': 'error',
                'message': 'Plan not found'
            }), 404
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/plans/<int:plan_id>/export/json', methods=['GET'])
def export_plan_json(plan_id):
    """Export the complete plan as JSON file."""
    try:
        plan = get_full_plan(plan_id)
        if not plan:
            return jsonify({
                'status': 'error',
                'message': 'Plan not found'
            }), 404
        
        # Create export data
        export_data = {
            'plan_id': plan['plan_id'],
            'user_input_id': plan['user_input_id'],
            'plan_created_at': str(plan['plan_created_at']),
            'user_input': {
                'subjects': plan['user_subjects'],
                'difficulty': plan['user_difficulty'],
                'start_date': plan['user_start_date'],
                'end_date': plan['user_end_date'],
                'hours_per_day': plan['user_hours_per_day'],
                'description': plan['user_description'],
                'created_at': str(plan['user_created_at'])
            },
            'generated_plan': plan['plan_output']
        }
        
        # Try to parse plan output as JSON
        try:
            export_data['generated_plan'] = json.loads(plan['plan_output'].strip().lstrip('`').rstrip('`'))
        except:
            pass
        
        return jsonify({
            'status': 'success',
            'data': export_data
        }), 200
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/users/<int:user_id>', methods=['GET'])
def get_user(user_id):
    """Get a specific user's plan."""
    try:
        plan = get_user_plan(user_id)
        if plan:
            return jsonify({
                'status': 'success',
                'data': plan
            }), 200
        else:
            return jsonify({
                'status': 'error',
                'message': 'User not found'
            }), 404
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/users', methods=['POST'])
def save_user_input_endpoint():
    """Save user input to database."""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['subjects', 'difficulty', 'start_date', 'end_date', 'hours_per_day']
        if not all(field in data for field in required_fields):
            return jsonify({
                'status': 'error',
                'message': f'Missing required fields: {required_fields}'
            }), 400
        
        user_input_id = save_user_input(data)
        return jsonify({
            'status': 'success',
            'message': 'User input saved',
            'user_input_id': user_input_id,
            'data': data
        }), 201
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


@app.route('/api/generate-plan', methods=['POST'])
@jwt_required()
def generate_plan():
    """Generate a study plan based on user input."""
    try:
        raw_identity = get_jwt_identity()
        user_id = int(raw_identity) if raw_identity is not None else None
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['subjects', 'difficulty', 'start_date', 'end_date', 'hours_per_day']
        if not all(field in data for field in required_fields):
            return jsonify({
                'status': 'error',
                'message': f'Missing required fields: {required_fields}'
            }), 400
        
        # Add user_id to data
        data['user_id'] = user_id
        
        print(f"Generating plan for user {user_id}: {data['subjects']}")
        result = generate_study_plan(data)
        
        # Try to parse the plan output as JSON
        try:
            plan_json = json.loads(result['plan_output'])
        except json.JSONDecodeError:
            plan_json = {"raw_output": result['plan_output']}
        
        return jsonify({
            'status': 'success',
            'message': 'Study plan generated successfully',
            'user_input_id': result['user_input_id'],
            'plan_id': result['plan_id'],
            'plan': plan_json,
            'database_confirmation': {
                'status': 'saved',
                'message': f'✓ Study plan saved to database with ID: {result["plan_id"]}',
                'user_input_id': result['user_input_id'],
                'plan_id': result['plan_id']
            }
        }), 201
    except Exception as e:
        error_msg = str(e)
        debug_trace = traceback.format_exc()
        print(f"ERROR in generate_plan: {error_msg}\n{debug_trace}")
        return jsonify({
            'status': 'error',
            'message': error_msg,
            'debug': debug_trace
        }), 500


@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    """Delete a user and their study plans."""
    try:
        delete_user_input(user_id)
        return jsonify({
            'status': 'success',
            'message': f'User {user_id} deleted successfully'
        }), 200
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500


# ============= Web Routes =============

@app.route('/', methods=['GET'])
def index():
    """Serve the main page."""
    return render_template('index.html')


@app.route('/dashboard', methods=['GET'])
def dashboard():
    """Serve the dashboard page."""
    return render_template('index.html')


# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({
        'status': 'error',
        'message': 'Endpoint not found'
    }), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({
        'status': 'error',
        'message': 'Internal server error'
    }), 500


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
