// ═══════════════════════════════════════════════════════
// StudyMind Frontend Application
// Bridges modern UI with AI Study Planner Backend API
// ═══════════════════════════════════════════════════════

const API_URL = 'http://127.0.0.1:5000/api';

// Global function for tab switching
function switchTab(tabName) {
  console.log('Switching to tab:', tabName);
  
  // Hide all tab content
  const tabs = document.querySelectorAll('.tab-content');
  tabs.forEach(tab => tab.classList.remove('active'));
  
  // Remove active class from all buttons
  const buttons = document.querySelectorAll('.tab-btn');
  buttons.forEach(btn => btn.classList.remove('active'));
  
  // Show selected tab
  const selectedTab = document.getElementById(`tab-${tabName}`);
  if (selectedTab) {
    selectedTab.classList.add('active');
  }
  
  // Add active class to clicked button
  const selectedBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
  if (selectedBtn) {
    selectedBtn.classList.add('active');
  }
}

const App = {
  state: {
    // Auth
    token: localStorage.getItem('auth_token') || null,
    user: null,
    
    // Plan data
    subjects: [],
    difficulty: 'Intermediate',
    startDate: '',
    endDate: '',
    hours: 4,
    description: '',
    username: '',
    currentPlan: null,
    currentPlanId: null,
    currentPlanData: null,
    progressByDay: {},
    currentStep: 1,
  },

  // ─── INITIALIZATION ───────────────────────────
  async init() {
    // Check if user is already logged in
    const savedToken = localStorage.getItem('auth_token');
    const savedUser = localStorage.getItem('user_info');
    
    if (savedToken) {
      this.state.token = savedToken;
      if (savedUser) {
        this.state.user = JSON.parse(savedUser);
        this.updateUserUI(this.state.user);
        this.showDashboard();
      } else {
        const valid = await this.verifyToken();
        if (valid) this.showDashboard();
      }
    }
    
    this.setupEventListeners();
    this.setDefaultDates();
  },

  setupEventListeners() {
    // Wait a tick to ensure DOM is fully ready
    setTimeout(() => {
      // Subject input - Enter key to add
      const subjectInput = document.getElementById('subject-input');
      if (subjectInput) {
        subjectInput.addEventListener('keypress', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.addSubject(subjectInput.value);
            subjectInput.value = '';
          }
        });
      }

      // Difficulty cards
      document.querySelectorAll('.diff-card').forEach(card => {
        card.addEventListener('click', () => {
          document.querySelectorAll('.diff-card').forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          const input = card.querySelector('input[type="radio"]');
          input.checked = true;
          this.state.difficulty = input.value;
        });
      });

      // Date inputs
      const startDateInput = document.getElementById('start-date');
      const endDateInput = document.getElementById('end-date');
      if (startDateInput) startDateInput.addEventListener('change', () => this.updateDates());
      if (endDateInput) endDateInput.addEventListener('change', () => this.updateDates());
    }, 10);
  },

  setDefaultDates() {
    const today = new Date();
    const endDate = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);

    const startStr = today.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];

    const startInput = document.getElementById('start-date');
    const endInput = document.getElementById('end-date');
    if (startInput) startInput.value = startStr;
    if (endInput) endInput.value = endStr;

    this.state.startDate = startStr;
    this.state.endDate = endStr;
  },

  // ─── SUBJECT MANAGEMENT ───────────────────────
  addSubject(subject) {
    if (!subject.trim()) return;
    if (!this.state.subjects.includes(subject)) {
      this.state.subjects.push(subject);
      this.renderSubjectTags();
    }
  },

  removeSubject(subject) {
    this.state.subjects = this.state.subjects.filter(s => s !== subject);
    this.renderSubjectTags();
  },

  renderSubjectTags() {
    const container = document.getElementById('subject-tags');
    if (!container) return;
    
    container.innerHTML = this.state.subjects.map(subject => `
      <div class="tag">
        <span>${subject}</span>
        <button onclick="App.removeSubject('${subject}')" class="tag-remove">×</button>
      </div>
    `).join('');
  },

  // ─── STEP NAVIGATION ───────────────────────────
  nextStep(currentStep) {
    if (currentStep === 1) {
      if (this.state.subjects.length === 0) {
        this.showToast('Please add at least one subject', 'error');
        return;
      }
    }

    this.state.currentStep = currentStep + 1;
    this.showStep(this.state.currentStep);
    this.updateReview();
  },

  prevStep(currentStep) {
    this.state.currentStep = currentStep - 1;
    this.showStep(this.state.currentStep);
  },

  showStep(stepNum) {
    document.querySelectorAll('.form-step').forEach(step => step.classList.remove('active'));
    document.querySelectorAll('.step').forEach(indicator => indicator.classList.remove('active'));

    document.getElementById(`form-step-${stepNum}`)?.classList.add('active');
    document.querySelector(`.step[data-step="${stepNum}"]`)?.classList.add('active');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  // ─── HOURS MANAGEMENT ───────────────────────────
  adjustHours(delta) {
    const newHours = Math.max(1, Math.min(12, this.state.hours + delta));
    this.setHours(newHours);
  },

  setHours(hours) {
    this.state.hours = hours;
    document.getElementById('hours-num').textContent = hours;
    this.updateReview();
  },

  // ─── DATE MANAGEMENT ───────────────────────────
  updateDates() {
    const startInput = document.getElementById('start-date');
    const endInput = document.getElementById('end-date');

    if (startInput?.value) this.state.startDate = startInput.value;
    if (endInput?.value) this.state.endDate = endInput.value;

    // Calculate days
    const start = new Date(this.state.startDate);
    const end = new Date(this.state.endDate);
    const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));

    const dateInfo = document.getElementById('date-info');
    const dateText = document.getElementById('date-info-text');
    if (dateInfo && dateText) {
      dateInfo.style.display = 'block';
      dateText.textContent = `${days} days to prepare`;
    }

    this.updateReview();
  },

  // ─── REVIEW SECTION ───────────────────────────
  updateReview() {
    const reviewSubjects = document.getElementById('review-subjects');
    const reviewDifficulty = document.getElementById('review-difficulty');
    const reviewDuration = document.getElementById('review-duration');
    const reviewHours = document.getElementById('review-hours');

    if (reviewSubjects) reviewSubjects.textContent = this.state.subjects.join(', ') || '—';
    if (reviewDifficulty) reviewDifficulty.textContent = this.state.difficulty;
    if (reviewDuration) {
      const start = new Date(this.state.startDate);
      const end = new Date(this.state.endDate);
      const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
      reviewDuration.textContent = `${days} days`;
    }
    if (reviewHours) reviewHours.textContent = `${this.state.hours}h/day`;
  },

  // ─── PLAN GENERATION ───────────────────────────
  async generatePlan() {
    if (!this.state.token) {
      this.showToast('Please log in first', 'error');
      return;
    }

    if (!this.validateForm()) return;

    // Show loading
    this.showStep(4);
    document.getElementById('generate-btn').disabled = true;
    document.getElementById('generate-btn-text').textContent = '⏳ Generating...';

    try {
      const descriptionInput = document.getElementById('description');
      this.state.description = descriptionInput?.value.trim() || '';

      const payload = {
        subjects: this.state.subjects.join(', '),
        difficulty: this.state.difficulty,
        start_date: this.state.startDate,
        end_date: this.state.endDate,
        hours_per_day: this.state.hours,
        description: this.state.description,
      };

      console.log('Sending to API:', payload);

      const response = await fetch(`${API_URL}/generate-plan`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders()
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();
      console.log('API Response:', result);

      if (response.ok) {
        this.state.currentPlan = result;
        this.state.currentPlanId = result.plan_id || result.user_input_id || this.state.currentPlanId || `plan-${Date.now()}`;
        this.state.currentPlanData = result.plan;
        this.state.progressByDay = this.loadProgressForPlan(this.state.currentPlanId);
        this.displayPlan(result);
        this.showToast('✓ Plan generated successfully!', 'success');
      } else {
        const message = result.message || result.msg || result.error || `Failed to generate plan (${response.status})`;
        if (response.status === 401) {
          this.logout();
          this.showToast('Session expired. Please log in again.', 'error');
          return;
        }
        if (result.debug) {
          console.error('Generate-plan debug:', result.debug);
        }
        throw new Error(message);
      }
    } catch (error) {
      console.error('Error:', error);
      this.showToast('Error: ' + error.message, 'error');
    } finally {
      document.getElementById('generate-btn').disabled = false;
      document.getElementById('generate-btn-text').textContent = '✦ Generate Plan';
    }
  },

  validateForm() {
    if (this.state.subjects.length === 0) {
      this.showToast('Please add at least one subject', 'error');
      return false;
    }
    if (!this.state.startDate || !this.state.endDate) {
      this.showToast('Please select both dates', 'error');
      return false;
    }
    if (new Date(this.state.startDate) >= new Date(this.state.endDate)) {
      this.showToast('End date must be after start date', 'error');
      return false;
    }
    return true;
  },

  // ─── PLAN DISPLAY ───────────────────────────
  displayPlan(planData) {
    let plan = planData.plan;
    const planId = planData.plan_id || planData.user_input_id || this.state.currentPlanId || `plan-${Date.now()}`;
    this.state.currentPlanId = planId;

    // Parse if string
    if (typeof plan === 'string') {
      let cleaned = plan.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
      }
      try {
        plan = JSON.parse(cleaned);
      } catch (e) {
        plan = { raw_output: cleaned };
      }
    }

    this.state.currentPlanData = plan;
    this.state.progressByDay = this.loadProgressForPlan(planId);
    this.state.progressHistory = this.loadProgressHistoryForPlan(planId);

    const statsElements = {
      days: document.getElementById('stat-days'),
      subjects: document.getElementById('stat-subjects'),
      hours: document.getElementById('stat-hours'),
      difficulty: document.getElementById('stat-difficulty'),
    };

    if (statsElements.days) statsElements.days.textContent = plan.total_days || '—';
    if (statsElements.subjects) statsElements.subjects.textContent = this.state.subjects.join(', ') || plan.subjects || '—';
    if (statsElements.hours) statsElements.hours.textContent = (this.state.hours || plan.hours_per_day || '—') + 'h';
    if (statsElements.difficulty) statsElements.difficulty.textContent = this.state.difficulty || plan.difficulty || '—';

    // Render progress insights
    const progress = this.calculateProgress(plan, this.state.progressByDay);
    progress.predictedCompletion = this.calculateTrendPrediction(progress);
    this.renderSmartProgress(progress);
    this.updateProgressHistory(planId, progress);
    this.renderProgressTrend(progress);
    this.renderResourceSuggestions(this.getResourceSuggestions(plan));

    // Ensure planner page shows the current generated plan
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-planner').classList.add('active');
    document.getElementById('planner-content').style.display = 'block';
    document.getElementById('past-plans-content').style.display = 'none';

    const subtitle = document.getElementById('planner-subtitle');
    if (subtitle) {
      subtitle.textContent = planData.created_at ? `Generated on ${new Date(planData.created_at).toLocaleDateString()}` : 'Your AI-generated study plan';
    }

    const container = document.getElementById('day-cards-container');
    if (container && plan.daily_schedule) {
      const days = Object.keys(plan.daily_schedule).sort((a, b) => {
        const numA = parseInt(a.split('_')[1]) || 0;
        const numB = parseInt(b.split('_')[1]) || 0;
        return numA - numB;
      });

      container.innerHTML = days.map((dayKey, idx) => {
        const day = plan.daily_schedule[dayKey];
        const completed = !!this.state.progressByDay[dayKey];

        const subjectBlocks = Object.entries(day.subjects || {}).map(([subject, hours]) => {
          const resources = this.getSubjectResources(plan, subject);
          return `
            <div class="subject-block">
              <div class="subject-chip">
                <span class="subject-name">${subject}</span>
                <span class="subject-hours">${hours}</span>
              </div>
              ${resources.length ? `
                <div class="subject-resource-list">
                  ${resources.map(resource => `
                    <a class="subject-resource-link" href="${resource.url}" target="_blank" rel="noopener noreferrer">
                      ${resource.title || 'Watch related video'}
                    </a>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

        return `
          <div class="day-card glass-card ${completed ? 'completed' : ''}" data-day-key="${dayKey}">
            <div class="day-header">
              <h3>Day ${idx + 1}</h3>
              <span class="day-date">${day.date || '—'}</span>
            </div>
            <div class="day-subjects">
              ${subjectBlocks}
            </div>
            ${day.notes ? `<p class="day-notes">${day.notes}</p>` : ''}
            <label class="day-complete">
              <input type="checkbox" ${completed ? 'checked' : ''} onchange="App.toggleDayCompletion('${planId}','${dayKey}')" />
              Mark this day as completed
            </label>
          </div>
        `;
      }).join('');
    } else if (container) {
      container.innerHTML = `<div class="empty-state"><p>No schedule was detected. Please generate a new plan.</p></div>`;
    }
  },

  getProgressKey(planId) {
    return `study_progress_${planId}`;
  },

  loadProgressForPlan(planId) {
    try {
      const raw = localStorage.getItem(this.getProgressKey(planId));
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      console.warn('Could not load progress for plan:', error);
      return {};
    }
  },

  saveProgressForPlan(planId) {
    try {
      localStorage.setItem(this.getProgressKey(planId), JSON.stringify(this.state.progressByDay));
    } catch (error) {
      console.warn('Could not save progress for plan:', error);
    }
  },

  getProgressHistoryKey(planId) {
    return `study_progress_history_${planId}`;
  },

  loadProgressHistoryForPlan(planId) {
    try {
      const raw = localStorage.getItem(this.getProgressHistoryKey(planId));
      return raw ? JSON.parse(raw) : [];
    } catch (error) {
      console.warn('Could not load progress history for plan:', error);
      return [];
    }
  },

  saveProgressHistoryForPlan(planId) {
    try {
      localStorage.setItem(this.getProgressHistoryKey(planId), JSON.stringify(this.state.progressHistory || []));
    } catch (error) {
      console.warn('Could not save progress history for plan:', error);
    }
  },

  updateProgressHistory(planId, progress) {
    const today = new Date().toISOString().slice(0, 10);
    if (!Array.isArray(this.state.progressHistory)) {
      this.state.progressHistory = this.loadProgressHistoryForPlan(planId);
    }

    const lastEntry = this.state.progressHistory[this.state.progressHistory.length - 1];
    if (lastEntry && lastEntry.date === today) {
      lastEntry.completionPct = progress.completionPct;
      lastEntry.completedDays = progress.completedDays;
    } else {
      this.state.progressHistory.push({
        date: today,
        completionPct: progress.completionPct,
        completedDays: progress.completedDays,
      });
    }

    if (this.state.progressHistory.length > 30) {
      this.state.progressHistory.shift();
    }
    this.saveProgressHistoryForPlan(planId);
  },

  calculateTrendPrediction(progress) {
    const history = this.state.progressHistory || [];
    if (history.length < 2 || progress.totalDays === 0) {
      return progress.predictedCompletion;
    }

    const points = history.map((entry, index) => ({ x: index + 1, y: entry.completionPct }));
    const n = points.length;
    const sumX = points.reduce((sum, point) => sum + point.x, 0);
    const sumY = points.reduce((sum, point) => sum + point.y, 0);
    const sumXY = points.reduce((sum, point) => sum + point.x * point.y, 0);
    const sumX2 = points.reduce((sum, point) => sum + point.x * point.x, 0);
    const slope = ((n * sumXY) - (sumX * sumY)) / ((n * sumX2) - (sumX * sumX) || 1);
    const intercept = (sumY - slope * sumX) / n;

    const nextDayIndex = history.length + 1;
    const predictedPct = Math.max(0, Math.min(100, Math.round(intercept + slope * nextDayIndex)));

    return predictedPct;
  },

  getSubjectList(plan) {

    let subjects = [];
    if (this.state.subjects && this.state.subjects.length) {
      subjects = this.state.subjects;
    } else if (plan.subjects) {
      if (Array.isArray(plan.subjects)) {
        subjects = plan.subjects;
      } else if (typeof plan.subjects === 'string') {
        subjects = plan.subjects.split(',').map(s => s.trim()).filter(Boolean);
      }
    } else if (plan.daily_schedule) {
      const day = Object.values(plan.daily_schedule)[0] || {};
      if (day.subjects) {
        subjects = Object.keys(day.subjects).map(s => s.trim()).filter(Boolean);
      }
    }
    return subjects;
  },

  getSubjectResources(plan, subject) {
    if (!plan || !plan.resources || typeof plan.resources !== 'object') {
      return [];
    }

    const exactMatch = plan.resources[subject];
    if (Array.isArray(exactMatch)) {
      return exactMatch.filter(resource => resource && resource.url);
    }

    const normalizedKey = Object.keys(plan.resources).find(key => key.toLowerCase() === subject.toLowerCase());
    if (normalizedKey && Array.isArray(plan.resources[normalizedKey])) {
      return plan.resources[normalizedKey].filter(resource => resource && resource.url);
    }

    return [];
  },

  getResourceSuggestions(plan) {
    const suggestions = [];
    const urlsSeen = new Set();

    if (plan && plan.resources && typeof plan.resources === 'object' && !Array.isArray(plan.resources)) {
      Object.entries(plan.resources).forEach(([subject, resources]) => {
        if (Array.isArray(resources)) {
          resources.forEach(resource => {
            if (resource && resource.url && !urlsSeen.has(resource.url)) {
              suggestions.push({
                title: resource.title || `${subject} resource`,
                url: resource.url,
                description: resource.description || `YouTube resource for ${subject}`,
              });
              urlsSeen.add(resource.url);
            }
          });
        }
      });
    }

    if (suggestions.length === 0) {
      const subjects = this.getSubjectList(plan);
      const searchLink = (subject, type) => {
        const query = encodeURIComponent(`${subject} ${type}`);
        return `https://www.youtube.com/results?search_query=${query}`;
      };
      const wikiLink = subject => `https://en.wikipedia.org/wiki/${encodeURIComponent(subject.replace(/\s+/g, '_'))}`;

      subjects.forEach(subject => {
        const youtubeUrl = searchLink(subject, 'tutorial');
        const wikiUrl = wikiLink(subject);
        if (!urlsSeen.has(youtubeUrl)) {
          suggestions.push({
            title: `${subject} on YouTube`,
            url: youtubeUrl,
            description: `Find beginner videos for ${subject}.`,
          });
          urlsSeen.add(youtubeUrl);
        }
        if (!urlsSeen.has(wikiUrl)) {
          suggestions.push({
            title: `${subject} on Wikipedia`,
            url: wikiUrl,
            description: `Read the Wikipedia overview for ${subject}.`,
          });
          urlsSeen.add(wikiUrl);
        }
      });
    }

    if (suggestions.length === 0) {
      suggestions.push({
        title: 'General Study Skills on YouTube',
        url: 'https://www.youtube.com/results?search_query=study+skills+tutorial',
        description: 'Start with study techniques and productivity tips.',
      });
      suggestions.push({
        title: 'Wikipedia — Learning',
        url: 'https://en.wikipedia.org/wiki/Learning',
        description: 'Read about effective study and learning strategies.',
      });
    }

    return suggestions.slice(0, 6);
  },

  renderResourceSuggestions(resources) {
    const container = document.getElementById('resource-list');
    if (!container) return;

    container.innerHTML = resources.map(resource => `
      <div class="resource-item">
        <div class="resource-details">
          <div class="resource-title">${resource.title}</div>
          <div class="resource-desc">${resource.description}</div>
        </div>
        <a class="resource-link" href="${resource.url}" target="_blank" rel="noopener noreferrer">
          Open
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3h7a1 1 0 0 1 1 1v7h-2V6.414l-9.293 9.293-1.414-1.414L18.586 5H14V3zM5 5h6v2H7.414l10.293 10.293-1.414 1.414L6 8.414V11H4V5a1 1 0 0 1 1-1z"/></svg>
        </a>
      </div>
    `).join('');
  },

  renderProgressTrend(progress) {
    const chart = document.getElementById('progress-trend-chart');
    if (!chart) return;

    const width = chart.clientWidth || 600;
    const height = chart.clientHeight || 180;
    const padding = 24;
    const history = this.state.progressHistory || [];
    const points = history.map((entry, index) => ({
      x: padding + ((width - padding * 2) * index) / Math.max(1, history.length - 1),
      y: height - padding - ((height - padding * 2) * entry.completionPct) / 100,
      value: entry.completionPct,
      label: entry.date,
    }));

    const targetLine = `M ${padding} ${height - padding} L ${width - padding} ${padding}`;
    const actualLine = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');

    const tooltipPoints = points.map(point => `
      <circle cx="${point.x}" cy="${point.y}" r="4" fill="rgba(16,185,129,0.95)" />
      <text x="${point.x}" y="${point.y - 10}" text-anchor="middle" font-size="11" fill="#fff">${point.value}%</text>
    `).join('');

    if (history.length === 0) {
      chart.innerHTML = `<text x="50%" y="50%" text-anchor="middle" fill="rgba(255,255,255,0.65)" font-size="14">Complete days to build your trend.</text>`;
      return;
    }

    chart.innerHTML = `
      <defs>
        <linearGradient id="trendGradient" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#7C3AED" />
          <stop offset="100%" stop-color="#3B82F6" />
        </linearGradient>
      </defs>
      <path d="${targetLine}" stroke="rgba(124,58,237,0.35)" stroke-width="2" stroke-dasharray="6 6" fill="none" />
      <path d="${actualLine}" stroke="url(#trendGradient)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />
      ${tooltipPoints}
    `;
  },

  toggleDayCompletion(planId, dayKey) {
    if (this.state.currentPlanId !== planId) {
      this.state.currentPlanId = planId;
      this.state.progressByDay = this.loadProgressForPlan(planId);
      this.state.progressHistory = this.loadProgressHistoryForPlan(planId);
    }

    const currentlyCompleted = !!this.state.progressByDay[dayKey];
    if (currentlyCompleted) {
      delete this.state.progressByDay[dayKey];
    } else {
      this.state.progressByDay[dayKey] = true;
    }

    this.saveProgressForPlan(planId);
    const plan = this.state.currentPlanData;
    if (plan) {
      const progress = this.calculateProgress(plan, this.state.progressByDay);
      progress.predictedCompletion = this.calculateTrendPrediction(progress);
      this.updateProgressHistory(planId, progress);
      this.renderSmartProgress(progress);
      this.renderProgressTrend(progress);
    }

    const card = document.querySelector(`[data-day-key="${dayKey}"]`);
    if (card) {
      card.classList.toggle('completed', !currentlyCompleted);
    }
  },

  calculateProgress(plan, progressByDay) {
    const dayKeys = plan.daily_schedule ? Object.keys(plan.daily_schedule).sort((a, b) => {
      const numA = parseInt(a.split('_')[1]) || 0;
      const numB = parseInt(b.split('_')[1]) || 0;
      return numA - numB;
    }) : [];

    const totalDays = dayKeys.length;
    const completedDays = dayKeys.filter(key => !!progressByDay[key]).length;
    const completionPct = totalDays ? Math.round((completedDays / totalDays) * 100) : 0;

    const today = new Date();
    const startDate = plan.start_date ? new Date(plan.start_date) : (dayKeys.length ? new Date(plan.daily_schedule[dayKeys[0]].date) : null);
    const elapsedDays = startDate ? Math.max(0, Math.ceil((today - startDate) / (1000 * 60 * 60 * 24)) + 1) : 0;
    const targetPct = totalDays ? Math.min(100, Math.round((Math.min(elapsedDays, totalDays) / totalDays) * 100)) : 0;

    const paceDiff = completionPct - targetPct;
    const predictedCompletion = Math.max(0, Math.min(100, completionPct + Math.round(paceDiff * 0.6)));

    let status = 'On track';
    let insight = 'Mark completed days to see smart progress insights.';
    if (totalDays) {
      if (completionPct === 0) {
        status = 'Just getting started';
        insight = 'Start your first session and the Smart Progress tracker will adapt to your pace.';
      } else if (completionPct >= targetPct + 10) {
        status = 'Ahead of schedule';
        insight = 'Great work! You are moving faster than expected and building a strong momentum.';
      } else if (completionPct >= targetPct) {
        status = 'On track';
        insight = 'Nice pace — keep following your daily sessions and the plan will stay aligned.';
      } else if (completionPct >= targetPct - 10) {
        status = 'Slightly behind';
        insight = 'You are a little behind schedule. Try to complete one more session today to regain momentum.';
      } else {
        status = 'Needs focus';
        insight = 'You are falling behind the ideal pace. Prioritize your highest-impact subjects and adjust your daily plan.';
      }
    }

    return {
      totalDays,
      completedDays,
      completionPct,
      elapsedDays,
      targetPct,
      predictedCompletion,
      status,
      insight,
    };
  },

  renderSmartProgress(progress) {
    const barFill = document.getElementById('progress-bar-fill');
    const statusLabel = document.getElementById('progress-status');
    const percentLabel = document.getElementById('progress-percent');
    const predictionLabel = document.getElementById('progress-prediction');
    const insightText = document.getElementById('smart-insight');

    if (barFill) barFill.style.width = `${progress.completionPct}%`;
    if (statusLabel) statusLabel.textContent = progress.status;
    if (percentLabel) percentLabel.textContent = `${progress.completionPct}%`;
    if (predictionLabel) predictionLabel.textContent = `${progress.predictedCompletion}%`;
    if (insightText) insightText.textContent = progress.insight;
  },

  // Show content, hide loading
  // ─── AUTHENTICATION ───────────────────────────
  async signIn() {
    const email = document.getElementById('signin-email').value.trim();
    const password = document.getElementById('signin-password').value;

    if (!email || !password) {
      this.showToast('Please enter both email and password', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        result = { message: response.statusText || 'Invalid server response' };
      }
      const token = result.access_token || result.token;

      if (response.ok && result.status === 'success' && token) {
        this.state.token = token;
        this.state.user = result.user;
        localStorage.setItem('auth_token', token);
        localStorage.setItem('user_info', JSON.stringify(result.user));
        this.updateUserUI(result.user);
        this.showToast('Login successful!', 'success');
        setTimeout(() => this.showDashboard(), 300);
      } else {
        this.showToast(result.message || 'Login failed', 'error');
      }
    } catch (error) {
      console.error('Login error:', error);
      this.showToast('Network error. Please try again.', 'error');
    }
  },

  async signUp() {
    const full_name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim().toLowerCase();
    const password = document.getElementById('signup-password').value;

    if (!full_name || !email || !password) {
      this.showToast('Please enter your name, email, and password', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name, email, password })
      });

      let result;
      try {
        result = await response.json();
      } catch (parseError) {
        result = { message: response.statusText || 'Invalid server response' };
      }
      const token = result.access_token || result.token;

      if (response.ok && result.status === 'success' && token) {
        this.state.token = token;
        this.state.user = result.user;
        localStorage.setItem('auth_token', token);
        localStorage.setItem('user_info', JSON.stringify(result.user));
        this.updateUserUI(result.user);
        this.showToast('Account created successfully!', 'success');
        setTimeout(() => this.showDashboard(), 300);
      } else {
        this.showToast(result.message || 'Signup failed', 'error');
      }
    } catch (error) {
      console.error('Signup error:', error);
      this.showToast('Network error. Please try again.', 'error');
    }
  },

  signInWithGoogle() {
    this.showToast('Google sign-in is not configured in this app.', 'info');
  },

  signOut() {
    this.logout();
  },

  updateUserUI(user) {
    const initials = (user.full_name || user.email)
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
    
    this.state.username = user.full_name || user.email;
    
    // Update sidebar
    const sidebarUsername = document.getElementById('sidebar-username');
    const plannerUsername = document.getElementById('planner-username');
    const avatar = document.getElementById('avatar') || document.querySelector('.sidebar-user .avatar');
    const avatarPlanner = document.getElementById('avatar-planner') || document.querySelector('#page-planner .avatar');
    
    if (sidebarUsername) sidebarUsername.textContent = this.state.username;
    if (plannerUsername) plannerUsername.textContent = this.state.username;
    if (avatar) avatar.textContent = initials;
    if (avatarPlanner) avatarPlanner.textContent = initials;
  },

  getAuthHeaders() {
    return this.state.token ? { 'Authorization': `Bearer ${this.state.token}` } : {};
  },

  async verifyToken() {
    if (!this.state.token) return false;
    try {
      const response = await fetch(`${API_URL}/auth/verify`, {
        headers: this.getAuthHeaders()
      });
      const result = await response.json();
      if (response.ok && result.status === 'success') {
        this.state.user = result.user;
        localStorage.setItem('user_info', JSON.stringify(result.user));
        this.updateUserUI(result.user);
        return true;
      }
    } catch (error) {
      console.warn('Token verification failed:', error);
    }
    this.logout();
    return false;
  },

  logout() {
    // Clear local storage
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_info');
    
    // Clear state
    this.state.token = null;
    this.state.user = null;
    this.state.subjects = [];
    this.state.currentPlan = null;
    
    // Show auth page
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-auth').classList.add('active');
    
    // Clear forms
    const loginEmail = document.getElementById('login-email');
    const loginPassword = document.getElementById('login-password');
    const signupName = document.getElementById('signup-name');
    const signupEmail = document.getElementById('signup-email');
    const signupPassword = document.getElementById('signup-password');
    const signupConfirm = document.getElementById('signup-confirm');

    if (loginEmail) loginEmail.value = '';
    if (loginPassword) loginPassword.value = '';
    if (signupName) signupName.value = '';
    if (signupEmail) signupEmail.value = '';
    if (signupPassword) signupPassword.value = '';
    if (signupConfirm) signupConfirm.value = ''; 
    
    this.showToast('Logged out successfully', 'info');
  },

  // ─── UI NAVIGATION ───────────────────────────
  showDashboard() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-dashboard').classList.add('active');
    this.state.currentStep = 1;
    this.showStep(1);
  },

  showPlanner() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-planner').classList.add('active');
    this.loadPastPlans();
  },

  showHistory() {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-planner').classList.add('active');
    this.loadPastPlans();
  },

  async loadPastPlans() {
    try {
      // Hide plan content, show past plans
      document.getElementById('planner-content').style.display = 'none';
      document.getElementById('past-plans-content').style.display = 'block';
      document.getElementById('past-plans-grid').innerHTML = '<div class="loading-state"><div class="loader-ring"></div><p>Loading your plans...</p></div>';

      const response = await fetch(`${API_URL}/users`, {
        headers: this.getAuthHeaders()
      });
      const result = await response.json();

      if (result.status === 'success' && result.data) {
        const plans = result.data;
        const countElement = document.getElementById('past-plans-count');
        if (countElement) countElement.textContent = `${plans.length} plan${plans.length !== 1 ? 's' : ''} saved`;

        if (plans.length === 0) {
          document.getElementById('empty-plans-state').style.display = 'block';
          document.getElementById('past-plans-grid').innerHTML = '';
          return;
        }

        document.getElementById('empty-plans-state').style.display = 'none';

        // Render past plans grid
        const grid = document.getElementById('past-plans-grid');
        grid.innerHTML = plans.map((plan, idx) => {
          const userInput = plan.user_input;
          const subjects = userInput?.subjects?.split(',').map(s => s.trim()).slice(0, 3) || ['Unknown'];
          const created = new Date(plan.created_at).toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric',
            year: 'numeric'
          });
          const planId = plan.id || plan.plan_id;

          return `
            <div class="past-plan-card glass-card">
              <div class="past-plan-header">
                <h3>Plan ${idx + 1}</h3>
                <span class="past-plan-date">${created}</span>
              </div>
              <div class="past-plan-subjects">
                ${subjects.map(s => `<span class="subject-badge">${s}</span>`).join('')}
                ${userInput?.subjects?.split(',').length > 3 ? `<span class="subject-badge more">+${userInput.subjects.split(',').length - 3}</span>` : ''}
              </div>
              <div class="past-plan-meta">
                <span class="meta-item">
                  <span class="meta-label">Difficulty:</span>
                  <span class="meta-value">${userInput?.difficulty || '—'}</span>
                </span>
                <span class="meta-item">
                  <span class="meta-label">Duration:</span>
                  <span class="meta-value">${userInput?.hours_per_day || '—'} h/day</span>
                </span>
              </div>
              <button class="btn-small glow-btn" onclick="App.viewPastPlan(${planId})">View Details →</button>
            </div>
          `;
        }).join('');
      } else {
        throw new Error(result.message || 'Failed to load plans');
      }
    } catch (error) {
      console.error('Error loading past plans:', error);
      this.showToast('Failed to load past plans: ' + error.message, 'error');
      document.getElementById('past-plans-grid').innerHTML = '<p class="error-message">Failed to load plans. Please try again.</p>';
    }
  },

  async viewPastPlan(planId) {
    try {
      const response = await fetch(`${API_URL}/plans/${planId}`, {
        headers: this.getAuthHeaders()
      });
      const result = await response.json();

      if (result.status === 'success') {
        // Update state with the loaded plan data
        const plan = result.data;
        this.state.subjects = (plan.user_input?.subjects || '').split(',').map(s => s.trim()).filter(s => s);
        this.state.difficulty = plan.user_input?.difficulty || 'Medium';
        this.state.hours = plan.user_input?.hours_per_day || 4;

        // Parse the plan output
        let planOutput = plan.plan_output;
        if (typeof planOutput === 'string') {
          let cleaned = planOutput.trim();
          if (cleaned.startsWith('```')) {
            cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
          }
          try {
            planOutput = JSON.parse(cleaned);
          } catch (e) {
            planOutput = { raw_output: cleaned };
          }
        }

        // Display the plan
        document.getElementById('past-plans-content').style.display = 'none';
        document.getElementById('planner-content').style.display = 'block';
        
        // Update header for past plan view
        document.getElementById('planner-subtitle').textContent = `Generated on ${new Date(plan.created_at).toLocaleDateString()}`;
        
        this.displayPlan({ plan: planOutput });
        this.showToast('Plan loaded successfully', 'success');
      } else {
        throw new Error(result.message || 'Failed to load plan');
      }
    } catch (error) {
      console.error('Error viewing past plan:', error);
      this.showToast('Failed to load plan details: ' + error.message, 'error');
    }
  },

  // ─── UTILITIES ───────────────────────────
  showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;

    toast.textContent = message;
    toast.className = `toast show ${type}`;

    setTimeout(() => {
      toast.classList.remove('show');
    }, 3000);
  },
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => App.init());
