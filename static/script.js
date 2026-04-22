// API Base URL
const API_URL = '/api';

// Form handling
document.getElementById('studyPlanForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const formData = {
        subjects: document.getElementById('subjects').value,
        difficulty: document.getElementById('difficulty').value,
        start_date: document.getElementById('start_date').value,
        end_date: document.getElementById('end_date').value,
        hours_per_day: parseFloat(document.getElementById('hours_per_day').value),
        description: document.getElementById('description').value || ''
    };
    
    console.log("Form data:", formData);
    
    // Show loading state
    document.getElementById('loading').style.display = 'block';
    document.getElementById('resultSection').style.display = 'none';
    
    try {
        const response = await fetch(`${API_URL}/generate-plan`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        console.log("Response:", result);
        
        if (response.ok) {
            displayResult(result);
            document.getElementById('studyPlanForm').reset();
        } else {
            showError(result.message || 'Failed to generate study plan');
        }
    } catch (error) {
        console.error("Fetch error:", error);
        showError('Network Error: ' + error.message);
    } finally {
        document.getElementById('loading').style.display = 'none';
    }
});

function displayResult(result) {
    const resultSection = document.getElementById('resultSection');
    const resultContent = document.getElementById('resultContent');
    
    let plan = result.plan;
    
    // If plan is a string, clean it and try to parse it
    if (typeof plan === 'string') {
        // Remove markdown code blocks if present
        let cleaned = plan.trim();
        if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
        }
        
        try {
            plan = JSON.parse(cleaned);
        } catch (e) {
            console.error("Failed to parse plan:", e);
            console.error("Plan string:", cleaned.substring(0, 200));
            plan = { raw_output: cleaned };
        }
    }
    
    // If plan is still a string or empty, show error
    if (typeof plan === 'string') {
        plan = { raw_output: plan };
    }
    
    let planHTML = `
        <div class="alert alert-success show">
            ✓ Study plan generated successfully!
        </div>
        
        ${result.database_confirmation ? `
        <div class="database-confirmation">
            <h4>💾 Saved to Database</h4>
            <p>${result.database_confirmation.message}</p>
            <div class="confirmation-details">
                <span>User Input ID: <strong>${result.database_confirmation.user_input_id}</strong></span>
                <span>Plan ID: <strong>${result.database_confirmation.plan_id}</strong></span>
            </div>
        </div>
        ` : ''}
        
        <div class="plan-container">
    `;
    
    // Display plan title if available
    if (plan.plan_title) {
        planHTML += `<h2 class="plan-title">${plan.plan_title}</h2>`;
    }
    
    // Display summary info
    if (plan.total_days) {
        planHTML += `
            <div class="plan-summary">
                <span class="summary-item">
                    📅 <strong>Total Days:</strong> ${plan.total_days}
                </span>
            </div>
        `;
    }
    
    // Display daily schedule
    if (plan.daily_schedule && Object.keys(plan.daily_schedule).length > 0) {
        planHTML += `<div class="schedule-section"><h3>📚 Daily Study Schedule</h3>`;
        
        // Sort days if they follow day_X pattern
        const days = Object.keys(plan.daily_schedule).sort((a, b) => {
            const numA = parseInt(a.split('_')[1]) || 0;
            const numB = parseInt(b.split('_')[1]) || 0;
            return numA - numB;
        });
        
        days.forEach((dayKey, index) => {
            const day = plan.daily_schedule[dayKey];
            const dayNumber = index + 1;
            
            planHTML += `
                <div class="day-card">
                    <div class="day-header">
                        <h4>Day ${dayNumber}</h4>
                        ${day.date ? `<span class="day-date">${day.date}</span>` : ''}
                    </div>
                    <div class="day-content">
            `;
            
            if (day.subjects && typeof day.subjects === 'object') {
                planHTML += `<div class="subjects-list">`;
                Object.entries(day.subjects).forEach(([subject, hours]) => {
                    planHTML += `
                        <div class="subject-item">
                            <span class="subject-name">${subject}</span>
                            <span class="subject-hours">${hours}</span>
                        </div>
                    `;
                });
                planHTML += `</div>`;
            }
            
            if (day.notes) {
                planHTML += `<p class="day-notes"><strong>Notes:</strong> ${day.notes}</p>`;
            }
            
            planHTML += `</div></div>`;
        });
        
        planHTML += `</div>`;
    }
    
    // Display tips if available
    if (plan.tips && Array.isArray(plan.tips) && plan.tips.length > 0) {
        planHTML += `
            <div class="tips-section">
                <h3>💡 Study Tips</h3>
                <div class="tips-list">
        `;
        plan.tips.forEach(tip => {
            planHTML += `<div class="tip-item">✓ ${tip}</div>`;
        });
        planHTML += `</div></div>`;
    }
    
    // Display raw data if it has other properties
    const excludeKeys = ['plan_title', 'total_days', 'daily_schedule', 'tips'];
    const otherKeys = Object.keys(plan).filter(k => !excludeKeys.includes(k));
    
    if (otherKeys.length > 0) {
        planHTML += `<div class="other-info">`;
        otherKeys.forEach(key => {
            const value = plan[key];
            if (key === 'raw_output') {
                planHTML += `
                    <div class="info-block">
                        <h4>Raw Output</h4>
                        <pre>${escapeHtml(value)}</pre>
                    </div>
                `;
            } else {
                planHTML += `
                    <div class="info-block">
                        <h4>${key}</h4>
                        <pre>${escapeHtml(JSON.stringify(value, null, 2))}</pre>
                    </div>
                `;
            }
        });
        planHTML += `</div>`;
    }
    
    planHTML += `
        </div>
        
        <div class="action-buttons">
            <button class="btn btn-secondary" onclick="window.location.href='/dashboard'">
                📊 View All Saved Plans
            </button>
            <button class="btn btn-secondary" onclick="document.getElementById('studyPlanForm').reset(); document.getElementById('resultSection').style.display = 'none';">
                ➕ Create Another Plan
            </button>
        </div>
    `;
    
    resultContent.innerHTML = planHTML;
    resultSection.style.display = 'block';
    resultSection.scrollIntoView({ behavior: 'smooth' });
}

// Helper function to escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showError(message) {
    const resultSection = document.getElementById('resultSection');
    const resultContent = document.getElementById('resultContent');
    
    let errorHTML = `
        <div class="alert alert-error show">
            <strong>✗ Error:</strong> ${message}
        </div>
        <p style="color: #666; margin-top: 10px;">
            <small>If the error persists, check that:</small>
        </p>
        <ul style="color: #666; margin-top: 5px;">
            <li>Your Groq API key is valid</li>
            <li>You have internet connection</li>
            <li>PostgreSQL is running locally</li>
            <li>All required fields are filled</li>
        </ul>
    `;
    
    resultContent.innerHTML = errorHTML;
    resultSection.style.display = 'block';
    resultSection.scrollIntoView({ behavior: 'smooth' });
}
