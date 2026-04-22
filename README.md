# 🎓 AI Study Planner API

A Flask-based REST API for generating personalized study plans using AI (powered by Groq API) and PostgreSQL database.

## 📋 Features

- ✅ Create personalized study plans with AI
- ✅ Save and retrieve study plans from database
- ✅ REST API endpoints for all operations
- ✅ Beautiful web interface for easy interaction
- ✅ Dashboard to view all study plans
- ✅ Delete study plans

## 🚀 Getting Started

### Prerequisites

- Python 3.8+
- PostgreSQL database
- Groq API key

### Installation

1. **Install dependencies:**
```bash
pip install -r requirements.txt
```

2. **Set up PostgreSQL database:**
```sql
CREATE DATABASE study_planner_db;
```

3. **Configure database credentials in `database.py`:**
```python
DB_CONFIG = {
    'host': 'localhost',
    'database': 'study_planner_db',
    'user': 'your_postgres_user',
    'password': 'your_postgres_password',
    'port': 5432
}
```

4. **Add Groq API key in `study_planner.py`:**
```python
GROQ_API_KEY = "your_groq_api_key"
```

### Running the Application

```bash
python app.py
```

The application will be available at `http://localhost:5000`

## 📡 API Endpoints

### Health Check
- **GET** `/api/health`
- Returns API status

### Study Plans
- **POST** `/api/generate-plan` - Generate a new study plan
- **GET** `/api/users` - Get all study plans
- **GET** `/api/users/<id>` - Get specific study plan
- **POST** `/api/users` - Save user input
- **DELETE** `/api/users/<id>` - Delete a study plan

### Web Pages
- **GET** `/` - Main form page
- **GET** `/dashboard` - View all study plans

## 📝 API Request/Response Examples

### Generate Study Plan
**Request:**
```json
POST /api/generate-plan
Content-Type: application/json

{
    "subjects": "Math, Physics",
    "difficulty": "Hard",
    "start_date": "2026-04-15",
    "end_date": "2026-05-15",
    "hours_per_day": 4,
    "description": "Exam preparation"
}
```

**Response:**
```json
{
    "status": "success",
    "message": "Study plan generated successfully",
    "user_input_id": 1,
    "plan_id": 1,
    "plan": {
        "week_1": {
            "monday": "Math basics - 2 hours",
            "tuesday": "Physics fundamentals - 2 hours",
            ...
        },
        ...
    }
}
```

### Get All Users
**Request:**
```
GET /api/users
```

**Response:**
```json
{
    "status": "success",
    "data": [
        {
            "input_id": 1,
            "subjects": "Math, Physics",
            "difficulty": "Hard",
            "start_date": "2026-04-15",
            "end_date": "2026-05-15",
            "hours_per_day": 4,
            "created_at": "2026-04-10T10:30:00",
            "plan_count": 1
        }
    ],
    "count": 1
}
```

### Delete Study Plan
**Request:**
```
DELETE /api/users/1
```

**Response:**
```json
{
    "status": "success",
    "message": "User 1 deleted successfully"
}
```

## 📁 Project Structure

```
AI Study Planner/
├── app.py                 # Main Flask application
├── database.py           # Database functions
├── study_planner.py      # AI plan generation
├── test_postgres.py      # Database tests
├── requirements.txt      # Python dependencies
├── templates/
│   ├── index.html       # Main form page
│   └── dashboard.html   # Dashboard page
└── static/
    ├── style.css        # Styling
    ├── script.js        # Form handling
    └── dashboard.js     # Dashboard functionality
```

## 🗄️ Database Schema

### user_inputs table
```sql
CREATE TABLE user_inputs (
    id SERIAL PRIMARY KEY,
    subjects TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    hours_per_day REAL NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### study_plans table
```sql
CREATE TABLE study_plans (
    id SERIAL PRIMARY KEY,
    user_input_id INTEGER NOT NULL,
    plan_output TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_input_id) REFERENCES user_inputs(id) ON DELETE CASCADE
);
```

## 🧪 Testing

Run the test file to verify database connection:
```bash
python test_postgres.py
```

## 🔧 Environment Variables

Create a `.env` file (optional):
```
GROQ_API_KEY=your_api_key
DB_HOST=localhost
DB_NAME=study_planner_db
DB_USER=postgres
DB_PASSWORD=your_password
```

## 📊 Error Handling

All API endpoints return standardized error responses:

```json
{
    "status": "error",
    "message": "Description of the error"
}
```

## 🔐 Security Notes

- Store API keys in environment variables (not in code)
- Use HTTPS in production
- Implement authentication for sensitive endpoints
- Validate all user inputs

## 🤝 Usage Example

```bash
# Test API with curl
curl -X POST http://localhost:5000/api/generate-plan \
  -H "Content-Type: application/json" \
  -d '{
    "subjects": "Math, Physics",
    "difficulty": "Medium",
    "start_date": "2026-04-15",
    "end_date": "2026-05-15",
    "hours_per_day": 3
  }'
```

## 📝 Notes

- The API automatically initializes the database on startup
- Study plans are stored as JSON text in the database
- All timestamps are in UTC

## 🚨 Troubleshooting

**Database connection error:**
- Verify PostgreSQL is running
- Check database credentials in `database.py`
- Ensure database `study_planner_db` exists

**API key error:**
- Verify Groq API key is set correctly
- Check API rate limits
- Ensure internet connection

**Port already in use:**
- Change port in `app.py`: `app.run(port=5001)`

## 📞 Support

For issues or questions, check the API responses for detailed error messages.

---

**Built with ❤️ using Flask & PostgreSQL**
