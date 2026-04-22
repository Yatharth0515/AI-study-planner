// API Base URL
const API_URL = '/api';

// Load users on page load
document.addEventListener('DOMContentLoaded', loadUsers);

async function loadUsers() {
    const usersList = document.getElementById('usersList');
    const loading = document.getElementById('loading');
    
    try {
        const response = await fetch(`${API_URL}/users`);
        const result = await response.json();
        
        if (response.ok && result.data.length > 0) {
            displayUsers(result.data);
        } else {
            usersList.innerHTML = `
                <div class="empty-state">
                    <p>📋 No study plans yet</p>
                    <a href="/" class="btn btn-primary">Create Your First Plan</a>
                </div>
            `;
        }
    } catch (error) {
        usersList.innerHTML = `
            <div class="alert alert-error show">
                Error loading study plans: ${error.message}
            </div>
        `;
    } finally {
        loading.style.display = 'none';
    }
}

function displayUsers(users) {
    const usersList = document.getElementById('usersList');
    
    let html = '';
    users.forEach(user => {
        html += `
            <div class="user-card">
                <h3>📚 ${user.subjects}</h3>
                <div class="user-info">
                    <div class="info-item">
                        <span>Difficulty</span>
                        <strong>${user.difficulty}</strong>
                    </div>
                    <div class="info-item">
                        <span>Duration</span>
                        <strong>${user.start_date} to ${user.end_date}</strong>
                    </div>
                    <div class="info-item">
                        <span>Study Hours/Day</span>
                        <strong>${user.hours_per_day} hours</strong>
                    </div>
                    <div class="info-item">
                        <span>Plans Generated</span>
                        <strong>${user.plan_count}</strong>
                    </div>
                    <div class="info-item">
                        <span>Created</span>
                        <strong>${new Date(user.created_at).toLocaleDateString()}</strong>
                    </div>
                </div>
                <div class="user-actions">
                    <button class="btn btn-secondary btn-small" onclick="viewPlanDetails(${user.input_id})">
                        View Details
                    </button>
                    <button class="btn btn-danger btn-small" onclick="deleteUser(${user.input_id})">
                        Delete
                    </button>
                </div>
            </div>
        `;
    });
    
    usersList.innerHTML = html;
}

async function viewPlanDetails(userId) {
    try {
        // Use the /api/users endpoint which returns both user input and plan data
        const response = await fetch(`${API_URL}/users/${userId}`);
        const result = await response.json();
        
        if (response.ok && result.data) {
            const data = result.data;
            let planOutput = data.plan_output;
            
            // Check if plan output exists
            if (!planOutput) {
                alert('No plan generated for this user yet');
                return;
            }
            
            // Clean markdown code blocks if present
            if (typeof planOutput === 'string') {
                let cleaned = planOutput.trim();
                if (cleaned.startsWith('```')) {
                    cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
                }
                planOutput = cleaned;
            }
            
            // Try to parse as JSON
            let plan;
            try {
                plan = JSON.parse(planOutput);
            } catch (e) {
                console.error("Failed to parse plan:", e);
                plan = { raw_output: planOutput };
            }
            
            displayPlanDetailsModal(data, plan);
        } else {
            alert('Error: Could not retrieve plan details');
        }
    } catch (error) {
        console.error('Fetch error:', error);
        alert('Error: ' + error.message);
    }
}

function displayPlanDetailsModal(dbData, plan) {
    // Create modal HTML
    let modalHTML = `
        <div class="modal-overlay" id="planModal">
            <div class="modal-content">
                <div class="modal-header">
                    <h2>📋 Study Plan Details</h2>
                    <button class="modal-close" onclick="closePlanModal()">✕</button>
                </div>
                
                <div class="modal-body">
                    <!-- User Input Section -->
                    <div class="detail-section">
                        <h3>👤 User Input</h3>
                        <div class="input-details">
                            <div class="detail-item">
                                <span class="label">Subjects:</span>
                                <span class="value">${dbData.subjects}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Difficulty:</span>
                                <span class="value">${dbData.difficulty}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Date Range:</span>
                                <span class="value">${dbData.start_date} to ${dbData.end_date}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Hours per Day:</span>
                                <span class="value">${dbData.hours_per_day}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Description:</span>
                                <span class="value">${dbData.description || 'N/A'}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Created:</span>
                                <span class="value">${new Date(dbData.input_created_at).toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Plan Output Section -->
                    <div class="detail-section">
                        <h3>📚 Generated Study Plan</h3>
    `;
    
    // Display plan title if available
    if (plan.plan_title) {
        modalHTML += `<h4 class="plan-title-detail">${plan.plan_title}</h4>`;
    }
    
    // Display summary info
    if (plan.total_days) {
        modalHTML += `
            <div class="plan-summary-detail">
                📅 <strong>Total Days:</strong> ${plan.total_days}
            </div>
        `;
    }
    
    // Display daily schedule
    if (plan.daily_schedule && Object.keys(plan.daily_schedule).length > 0) {
        modalHTML += `<div class="schedule-detail">`;
        
        const days = Object.keys(plan.daily_schedule).sort((a, b) => {
            const numA = parseInt(a.split('_')[1]) || 0;
            const numB = parseInt(b.split('_')[1]) || 0;
            return numA - numB;
        });
        
        days.forEach((dayKey, index) => {
            const day = plan.daily_schedule[dayKey];
            const dayNumber = index + 1;
            
            modalHTML += `
                <div class="day-detail-card">
                    <h5>Day ${dayNumber} ${day.date ? `(${day.date})` : ''}</h5>
            `;
            
            if (day.subjects && typeof day.subjects === 'object') {
                modalHTML += `<div class="subjects-detail">`;
                Object.entries(day.subjects).forEach(([subject, hours]) => {
                    modalHTML += `<div class="subject-detail">📖 ${subject} - ${hours}</div>`;
                });
                modalHTML += `</div>`;
            }
            
            if (day.notes) {
                modalHTML += `<p class="notes-detail"><strong>Notes:</strong> ${day.notes}</p>`;
            }
            
            modalHTML += `</div>`;
        });
        
        modalHTML += `</div>`;
    }
    
    // Display tips
    if (plan.tips && Array.isArray(plan.tips) && plan.tips.length > 0) {
        modalHTML += `
            <div class="tips-detail">
                <h4>💡 Study Tips</h4>
        `;
        plan.tips.forEach(tip => {
            modalHTML += `<div class="tip-detail">✓ ${tip}</div>`;
        });
        modalHTML += `</div>`;
    }
    
    modalHTML += `
                    </div>
                    
                    <!-- Metadata -->
                    <div class="detail-section metadata">
                        <h3>ℹ️ Metadata</h3>
                        <div class="metadata-items">
                            <div class="detail-item">
                                <span class="label">User Input ID:</span>
                                <span class="value">${dbData.input_id}</span>
                            </div>
                            <div class="detail-item">
                                <span class="label">Plan Created:</span>
                                <span class="value">${new Date(dbData.plan_created_at).toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="modal-footer">
                    <button class="btn btn-secondary" onclick="closePlanModal()">Close</button>
                </div>
            </div>
        </div>
    `;
    
    // Remove any existing modal
    const existingModal = document.getElementById('planModal');
    if (existingModal) existingModal.remove();
    
    // Add modal to page
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Show modal with animation
    setTimeout(() => {
        document.getElementById('planModal').classList.add('show');
    }, 10);
}

function closePlanModal() {
    const modal = document.getElementById('planModal');
    if (modal) {
        modal.classList.remove('show');
        setTimeout(() => modal.remove(), 300);
    }
}

function downloadPlanJSON(planId) {
    // Redirect to export endpoint
    window.location.href = `/api/plans/${planId}/export/json`;
}

async function deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this study plan? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/users/${userId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            alert('Study plan deleted successfully');
            loadUsers(); // Reload the list
        } else {
            const result = await response.json();
            alert('Error: ' + (result.message || 'Failed to delete'));
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}
