/**
 * StudeTrack - Premium College Attendance Tracker
 * Front-end logic, local storage state management, calculations, and Chart.js integration.
 */

// ==========================================================================
// 1. Core State & Data Initialization
// ==========================================================================
let state = {
    subjects: [],
    logs: [],
    theme: 'dark'
};

// Default Mock Data to "wow" the user on first load
const MOCK_SUBJECTS = [
    { id: 'mock-1', name: 'Mathematics IV', code: 'MATH-401', target: 75, initialPresent: 14, initialAbsent: 2 },
    { id: 'mock-2', name: 'Computer Networks', code: 'CS-402', target: 75, initialPresent: 18, initialAbsent: 6 },
    { id: 'mock-3', name: 'Software Engineering', code: 'CS-403', target: 80, initialPresent: 10, initialAbsent: 1 },
    { id: 'mock-4', name: 'Database Management Systems', code: 'CS-404', target: 75, initialPresent: 8, initialAbsent: 4 }
];

const MOCK_LOGS = [
    { id: 'log-mock-1', subjectId: 'mock-2', subjectName: 'Computer Networks', date: '2026-07-28', status: 'present', timestamp: 1785220200000 },
    { id: 'log-mock-2', subjectId: 'mock-1', subjectName: 'Mathematics IV', date: '2026-07-29', status: 'present', timestamp: 1785306600000 },
    { id: 'log-mock-3', subjectId: 'mock-4', subjectName: 'Database Management Systems', date: '2026-07-29', status: 'absent', timestamp: 1785310200000 },
    { id: 'log-mock-4', subjectId: 'mock-3', subjectName: 'Software Engineering', date: '2026-07-30', status: 'present', timestamp: 1785393000000 },
    { id: 'log-mock-5', subjectId: 'mock-2', subjectName: 'Computer Networks', date: '2026-07-31', status: 'absent', timestamp: 1785483000000 }
];

// Load State from LocalStorage
function loadState() {
    try {
        const storedSubjects = localStorage.getItem('studetrack_subjects');
        const storedLogs = localStorage.getItem('studetrack_logs');
        const storedTheme = localStorage.getItem('studetrack_theme');

        if (storedSubjects && storedLogs) {
            state.subjects = JSON.parse(storedSubjects);
            state.logs = JSON.parse(storedLogs);
        } else {
            // Seed mock data
            state.subjects = [...MOCK_SUBJECTS];
            state.logs = [...MOCK_LOGS];
            saveState();
        }

        if (storedTheme) {
            state.theme = storedTheme;
        } else {
            state.theme = 'dark';
        }
        document.documentElement.setAttribute('data-theme', state.theme);
    } catch (e) {
        console.error("Failed to load local storage state, using empty state.", e);
        state.subjects = [];
        state.logs = [];
    }
}

// Save State to LocalStorage
function saveState() {
    try {
        localStorage.setItem('studetrack_subjects', JSON.stringify(state.subjects));
        localStorage.setItem('studetrack_logs', JSON.stringify(state.logs));
        localStorage.setItem('studetrack_theme', state.theme);
    } catch (e) {
        console.error("Failed to save state to local storage.", e);
    }
}

// ==========================================================================
// 2. Calculations & Analytical Logic
// ==========================================================================

/**
 * Computes active present/absent count for a subject based on its initial value
 * and incremental log entries.
 */
function getSubjectCounts(subject) {
    const subLogs = state.logs.filter(log => log.subjectId === subject.id);
    const presentFromLogs = subLogs.filter(log => log.status === 'present').length;
    const absentFromLogs = subLogs.filter(log => log.status === 'absent').length;

    const present = subject.initialPresent + presentFromLogs;
    const absent = subject.initialAbsent + absentFromLogs;
    const total = present + absent;
    const pct = total > 0 ? Math.round((present / total) * 100) : 100;
    
    // Status tracking
    const target = subject.target;
    const isOnTrack = pct >= target;

    // Recommendation logic
    let recommendation = "";
    if (total === 0) {
        recommendation = `No classes logged yet. Target is ${target}%.`;
    } else if (isOnTrack) {
        if (target === 100) {
            recommendation = "Perfect! Attend all classes to maintain 100%.";
        } else {
            // How many classes can they miss?
            const maxMissable = Math.floor((100 * present - target * total) / target);
            if (maxMissable > 0) {
                recommendation = `Safe to miss next ${maxMissable} class${maxMissable > 1 ? 'es' : ''}.`;
            } else {
                recommendation = `On track! Cannot miss any upcoming classes.`;
            }
        }
    } else {
        if (target === 100) {
            recommendation = `100% target is now impossible (missed ${absent} class${absent > 1 ? 'es' : ''}).`;
        } else {
            // How many consecutive classes to attend?
            const classesNeeded = Math.ceil((target * total - 100 * present) / (100 - target));
            recommendation = `Attend next ${classesNeeded} class${classesNeeded > 1 ? 'es' : ''} to reach ${target}%.`;
        }
    }

    return {
        present,
        absent,
        total,
        pct,
        isOnTrack,
        recommendation
    };
}

/**
 * Calculates global stats for header dashboard
 */
function getGlobalStats() {
    let totalPresent = 0;
    let totalAbsent = 0;
    let compliantCount = 0;

    state.subjects.forEach(subject => {
        const counts = getSubjectCounts(subject);
        totalPresent += counts.present;
        totalAbsent += counts.absent;
        if (counts.pct >= subject.target) {
            compliantCount++;
        }
    });

    const totalConducted = totalPresent + totalAbsent;
    const overallPct = totalConducted > 0 ? Math.round((totalPresent / totalConducted) * 100) : 0;
    const complianceRatio = `${compliantCount}/${state.subjects.length}`;

    return {
        overallPct,
        totalPresent,
        totalAbsent,
        totalConducted,
        complianceRatio,
        totalSubjects: state.subjects.length
    };
}

// ==========================================================================
// 3. UI Rendering & Template Builders
// ==========================================================================

// Global Chart References
let dashboardChartRef = null;
let analyticsChartRef = null;

// Re-render the whole app UI based on current state
function renderApp() {
    const stats = getGlobalStats();

    // Render Header Dashboard Stats
    document.getElementById('stat-overall-pct').textContent = `${stats.overallPct}%`;
    document.getElementById('stat-total-present').textContent = stats.totalPresent;
    document.getElementById('stat-total-absent').textContent = stats.totalAbsent;
    document.getElementById('stat-total-conducted').textContent = `Total classes: ${stats.totalConducted}`;
    document.getElementById('stat-compliance-ratio').textContent = stats.complianceRatio;

    // Update progress ring on overall attendance stat
    const ring = document.getElementById('ring-overall');
    const radius = ring.r.baseVal.value;
    const circumference = 2 * Math.PI * radius;
    ring.style.strokeDasharray = `${circumference}`;
    const offset = circumference - (stats.overallPct / 100) * circumference;
    ring.style.strokeDashoffset = offset;

    // Populate log dropdown selections
    populateLogSubjectSelect();

    // Render Views
    renderDashboardView();
    renderSubjectsView();
    renderLogsView();
    renderAnalyticsView();

    // Refresh Lucide Icons
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

// Populate the Subject select dropdown in quick attendance modal
function populateLogSubjectSelect() {
    const select = document.getElementById('log-select-subject');
    select.innerHTML = '<option value="" disabled selected>Choose a subject...</option>';
    
    state.subjects.forEach(sub => {
        const option = document.createElement('option');
        option.value = sub.id;
        option.textContent = sub.name + (sub.code ? ` (${sub.code})` : '');
        select.appendChild(option);
    });
}

// Render Dashboard View
function renderDashboardView() {
    const container = document.getElementById('subjects-container');
    const emptyState = document.getElementById('subjects-empty-state');
    const filterVal = document.getElementById('subject-filter').value;

    // Clear previous dynamic subject cards
    const cards = container.querySelectorAll('.subject-card');
    cards.forEach(card => card.remove());

    if (state.subjects.length === 0) {
        emptyState.style.display = 'flex';
        renderDashboardChart([]);
        renderRecentLogs([]);
        return;
    }

    emptyState.style.display = 'none';

    // Apply Filter
    let filteredSubjects = state.subjects;
    if (filterVal === 'low') {
        filteredSubjects = state.subjects.filter(sub => {
            const counts = getSubjectCounts(sub);
            return counts.pct < sub.target;
        });
    } else if (filterVal === 'good') {
        filteredSubjects = state.subjects.filter(sub => {
            const counts = getSubjectCounts(sub);
            return counts.pct >= sub.target;
        });
    }

    // Render Cards
    filteredSubjects.forEach(subject => {
        const counts = getSubjectCounts(subject);
        const cardClass = counts.isOnTrack ? 'status-good' : 'status-low';
        const badgeClass = counts.isOnTrack ? 'badge-good' : 'badge-low';
        const badgeText = counts.isOnTrack ? 'On Track' : 'Below Target';
        const codeSpan = subject.code ? `<span class="subject-code">${subject.code}</span>` : '';
        const recommendIcon = counts.isOnTrack ? 'check-circle-2' : 'alert-circle';

        const card = document.createElement('div');
        card.className = `subject-card glass-card ${cardClass}`;
        card.id = `subject-card-${subject.id}`;
        card.innerHTML = `
            <div class="subject-card-header">
                <div class="subject-info">
                    ${codeSpan}
                    <h3 class="subject-title" title="${subject.name}">${subject.name}</h3>
                </div>
                <div class="card-options-wrapper">
                    <button class="btn-card-options" onclick="toggleCardDropdown(event, '${subject.id}')">
                        <i data-lucide="more-vertical"></i>
                    </button>
                    <div class="card-options-dropdown" id="dropdown-${subject.id}">
                        <button class="dropdown-item" onclick="openEditSubjectModal('${subject.id}')">
                            <i data-lucide="edit-3"></i> Edit
                        </button>
                        <button class="dropdown-item danger" onclick="confirmDeleteSubject('${subject.id}')">
                            <i data-lucide="trash-2"></i> Delete
                        </button>
                    </div>
                </div>
            </div>

            <div class="subject-stats-row">
                <span class="subject-pct">${counts.pct}%</span>
                <span class="subject-pct-label">attended</span>
                <span class="subject-badge ${badgeClass}">${badgeText}</span>
            </div>

            <div class="subject-progress-container">
                <div class="subject-progress-bar" style="width: ${counts.pct}%"></div>
                <div class="subject-target-marker" style="left: ${subject.target}%" title="Target: ${subject.target}%"></div>
            </div>

            <p class="classes-ratio-text">
                Attended: <strong>${counts.present}</strong> / ${counts.total} classes
            </p>

            <div class="subject-recommendation">
                <i data-lucide="${recommendIcon}"></i>
                <span>${counts.recommendation}</span>
            </div>

            <div class="subject-card-actions">
                <button class="btn-attendance btn-present" onclick="quickLog('${subject.id}', 'present')">
                    <i data-lucide="check"></i> Present
                </button>
                <button class="btn-attendance btn-absent" onclick="quickLog('${subject.id}', 'absent')">
                    <i data-lucide="x"></i> Absent
                </button>
            </div>
        `;
        container.appendChild(card);
    });

    // Draw Dashboard Chart
    renderDashboardChart(state.subjects);
    
    // Draw Recent Logs list
    renderRecentLogs(state.logs);
}

// Render Subjects View
function renderSubjectsView() {
    const tbody = document.getElementById('subjects-table-body');
    tbody.innerHTML = '';

    if (state.subjects.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 2rem;">No subjects added yet.</td></tr>';
        return;
    }

    state.subjects.forEach(sub => {
        const counts = getSubjectCounts(sub);
        const statusBadge = counts.isOnTrack 
            ? `<span class="table-badge present">On Track</span>` 
            : `<span class="table-badge absent">Below Target</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>
                <strong>${sub.name}</strong>
                ${sub.code ? `<div style="font-size: 0.75rem; color: var(--text-muted);">${sub.code}</div>` : ''}
            </td>
            <td>${counts.present}</td>
            <td>${counts.absent}</td>
            <td>${counts.total}</td>
            <td>${sub.target}%</td>
            <td><strong>${counts.pct}%</strong></td>
            <td>${statusBadge}</td>
            <td class="text-right">
                <button class="btn-table-action" onclick="openEditSubjectModal('${sub.id}')" title="Edit Subject">
                    <i data-lucide="edit-2" style="width: 16px; height: 16px;"></i>
                </button>
                <button class="btn-table-action danger-hover" onclick="confirmDeleteSubject('${sub.id}')" title="Delete Subject">
                    <i data-lucide="trash" style="width: 16px; height: 16px;"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Render Attendance Logs View
function renderLogsView() {
    const tbody = document.getElementById('logs-table-body');
    const searchVal = document.getElementById('log-search-input').value.toLowerCase();
    const statusFilterVal = document.getElementById('log-status-filter').value;
    
    tbody.innerHTML = '';

    // Filter logs
    let filteredLogs = [...state.logs];

    // Sort by timestamp desc
    filteredLogs.sort((a, b) => b.timestamp - a.timestamp);

    if (searchVal) {
        filteredLogs = filteredLogs.filter(log => log.subjectName.toLowerCase().includes(searchVal));
    }

    if (statusFilterVal !== 'all') {
        filteredLogs = filteredLogs.filter(log => log.status === statusFilterVal);
    }

    if (filteredLogs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; padding: 2rem;">No matching logs found.</td></tr>';
        return;
    }

    filteredLogs.forEach(log => {
        const formattedDate = new Date(log.timestamp).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });

        const statusBadge = log.status === 'present'
            ? `<span class="table-badge present">Present</span>`
            : `<span class="table-badge absent">Absent</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${formattedDate}</td>
            <td><strong>${log.subjectName}</strong></td>
            <td>${statusBadge}</td>
            <td class="text-right">
                <button class="btn-table-action danger-hover" onclick="undoLog('${log.id}')" title="Delete Log Entry">
                    <i data-lucide="trash-2" style="width: 16px; height: 16px;"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Render Analytics View
function renderAnalyticsView() {
    const container = document.getElementById('analytics-insights-container');
    container.innerHTML = '';

    if (state.subjects.length === 0) {
        container.innerHTML = `
            <div class="empty-state-mini">
                <i data-lucide="info"></i>
                <span>Add subjects to generate insights.</span>
            </div>
        `;
        renderLargeAnalyticsChart([]);
        return;
    }

    // Process insights
    const stats = getGlobalStats();
    let lowSubjects = [];
    let highSubjects = [];
    let noClassesCount = 0;

    state.subjects.forEach(sub => {
        const counts = getSubjectCounts(sub);
        if (counts.total === 0) {
            noClassesCount++;
        } else if (counts.pct < sub.target) {
            lowSubjects.push({ sub, counts });
        } else {
            highSubjects.push({ sub, counts });
        }
    });

    // 1. Overall Health Card
    let healthTitle = "Excellent Work!";
    let healthDesc = "All your courses are currently meeting their attendance requirements. Keep it up!";
    let healthIcon = "check-circle";
    let healthType = "success";

    if (lowSubjects.length > 0) {
        healthTitle = "Attention Required";
        healthDesc = `You are falling below target in ${lowSubjects.length} subject${lowSubjects.length > 1 ? 's' : ''}. Prioritize these classes.`;
        healthIcon = "alert-triangle";
        healthType = "warning";
    }

    createInsightCard(healthTitle, healthDesc, healthIcon, healthType);

    // 2. Actionable Subject Suggestion (Critical subject)
    if (lowSubjects.length > 0) {
        // Find the one furthest behind target
        lowSubjects.sort((a, b) => {
            const gapA = a.sub.target - a.counts.pct;
            const gapB = b.sub.target - b.counts.pct;
            return gapB - gapA;
        });

        const worst = lowSubjects[0];
        const classesNeeded = Math.ceil((worst.sub.target * worst.counts.total - 100 * worst.counts.present) / (100 - worst.sub.target));
        createInsightCard(
            `Crucial Priority: ${worst.sub.name}`,
            `You need to attend the next **${classesNeeded} consecutive** classes to get back to ${worst.sub.target}% (currently at ${worst.counts.pct}%).`,
            "activity",
            "warning"
        );
    }

    // 3. Positive Reinforcement
    if (highSubjects.length > 0) {
        // Find subject with highest percentage
        highSubjects.sort((a, b) => b.counts.pct - a.counts.pct);
        const best = highSubjects[0];
        const maxMissable = Math.floor((100 * best.counts.present - best.sub.target * best.counts.total) / best.sub.target);
        
        let message = `Amazing attendance of **${best.counts.pct}%**!`;
        if (best.sub.target !== 100 && maxMissable > 0) {
            message += ` You can safely afford to miss the next ${maxMissable} class${maxMissable > 1 ? 'es' : ''} if necessary.`;
        } else {
            message += ` You're completely clear of your target of ${best.sub.target}%.`;
        }

        createInsightCard(
            `Leading Course: ${best.sub.name}`,
            message,
            "award",
            "success"
        );
    }

    // Render Large Analytics Chart
    renderLargeAnalyticsChart(state.subjects);
}

function createInsightCard(title, description, icon, type) {
    const container = document.getElementById('analytics-insights-container');
    const card = document.createElement('div');
    card.className = 'insight-card';
    card.innerHTML = `
        <div class="insight-icon-box ${type}">
            <i data-lucide="${icon}"></i>
        </div>
        <div class="insight-details">
            <h4>${title}</h4>
            <p>${description}</p>
        </div>
    `;
    container.appendChild(card);
}

// Render Recent Logs list on dashboard panel
function renderRecentLogs(logsList) {
    const container = document.getElementById('recent-logs-container');
    container.innerHTML = '';

    if (logsList.length === 0) {
        container.innerHTML = `
            <div class="empty-state-mini">
                <i data-lucide="calendar"></i>
                <span>No attendance logs yet. Use quick action buttons to log.</span>
            </div>
        `;
        return;
    }

    // Get 5 most recent
    const sorted = [...logsList].sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);

    sorted.forEach(log => {
        const timeAgo = formatTimeAgo(log.timestamp);
        const statusClass = log.status === 'present' ? 'present' : 'absent';
        const item = document.createElement('div');
        item.className = 'log-item';
        item.innerHTML = `
            <div class="log-indicator ${statusClass}"></div>
            <div class="log-info-text">
                Logged <strong>${log.status}</strong> for <strong>${log.subjectName}</strong>
                <span class="log-time">${timeAgo}</span>
            </div>
            <button class="btn-undo-log" onclick="undoLog('${log.id}')" title="Undo this action">
                <i data-lucide="undo-2"></i>
            </button>
        `;
        container.appendChild(item);
    });
}

// Helpers for human-readable dates
function formatTimeAgo(timestamp) {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
}

// ==========================================================================
// 4. Charting Integrations (Chart.js)
// ==========================================================================

function getChartThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    return {
        textColor: isDark ? '#94a3b8' : '#475569',
        gridColor: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)',
        cardBg: isDark ? 'rgba(23, 33, 53, 0.45)' : 'rgba(255, 255, 255, 0.7)'
    };
}

function renderDashboardChart(subjectsList) {
    const ctx = document.getElementById('dashboard-chart').getContext('2d');
    
    // Destroy existing instance to prevent hover bugs
    if (dashboardChartRef) {
        dashboardChartRef.destroy();
    }

    if (subjectsList.length === 0) {
        // Clear canvas
        ctx.clearRect(0, 0, 300, 300);
        return;
    }

    const labels = subjectsList.map(s => s.name);
    const dataCurrent = subjectsList.map(s => getSubjectCounts(s).pct);
    const dataTargets = subjectsList.map(s => s.target);
    const colors = getChartThemeColors();

    dashboardChartRef = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Current Attendance (%)',
                    data: dataCurrent,
                    backgroundColor: 'rgba(59, 130, 246, 0.55)',
                    borderColor: '#3b82f6',
                    borderWidth: 1.5,
                    borderRadius: 6,
                },
                {
                    label: 'Target (%)',
                    data: dataTargets,
                    type: 'line',
                    borderColor: '#f59e0b',
                    borderWidth: 2,
                    fill: false,
                    pointStyle: 'circle',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: colors.textColor,
                        font: { family: 'Outfit', size: 11 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${context.raw}%`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: colors.textColor,
                        font: { family: 'Outfit', size: 9 },
                        callback: function(val, index) {
                            const label = this.getLabelForValue(val);
                            return label.length > 15 ? label.substr(0, 12) + '...' : label;
                        }
                    },
                    grid: { display: false }
                },
                y: {
                    min: 0,
                    max: 100,
                    ticks: {
                        color: colors.textColor,
                        font: { family: 'Outfit', size: 10 },
                        stepSize: 20
                    },
                    grid: { color: colors.gridColor }
                }
            }
        }
    });
}

function renderLargeAnalyticsChart(subjectsList) {
    const ctx = document.getElementById('large-analytics-chart').getContext('2d');

    if (analyticsChartRef) {
        analyticsChartRef.destroy();
    }

    if (subjectsList.length === 0) {
        ctx.clearRect(0, 0, 500, 500);
        return;
    }

    const labels = subjectsList.map(s => s.name);
    const presentData = subjectsList.map(s => getSubjectCounts(s).present);
    const absentData = subjectsList.map(s => getSubjectCounts(s).absent);
    const colors = getChartThemeColors();

    analyticsChartRef = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Classes Attended (Present)',
                    data: presentData,
                    backgroundColor: 'rgba(16, 185, 129, 0.6)',
                    borderColor: '#10b981',
                    borderWidth: 1.5,
                    borderRadius: 6,
                },
                {
                    label: 'Classes Missed (Absent)',
                    data: absentData,
                    backgroundColor: 'rgba(244, 63, 94, 0.6)',
                    borderColor: '#f43f5e',
                    borderWidth: 1.5,
                    borderRadius: 6,
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: colors.textColor,
                        font: { family: 'Outfit', size: 12 }
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    ticks: {
                        color: colors.textColor,
                        font: { family: 'Outfit', size: 10 }
                    },
                    grid: { display: false }
                },
                y: {
                    stacked: true,
                    ticks: {
                        color: colors.textColor,
                        font: { family: 'Outfit', size: 11 },
                        precision: 0
                    },
                    grid: { color: colors.gridColor }
                }
            }
        }
    });
}

// Redraw charts on theme change or resize
function refreshChartsTheme() {
    if (state.subjects.length > 0) {
        renderDashboardChart(state.subjects);
        renderLargeAnalyticsChart(state.subjects);
    }
}

// ==========================================================================
// 5. Actions, Operations, and State Updators
// ==========================================================================

// Toast Helper
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconName = 'info';
    if (type === 'success') iconName = 'check-circle';
    if (type === 'error') iconName = 'alert-triangle';

    toast.innerHTML = `
        <i data-lucide="${iconName}"></i>
        <div class="toast-msg">${message}</div>
    `;
    
    container.appendChild(toast);
    
    if (window.lucide) {
        window.lucide.createIcons();
    }

    // Auto-remove toast
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// Increment quick log values from dashboard card buttons
function quickLog(subjectId, status) {
    const subject = state.subjects.find(sub => sub.id === subjectId);
    if (!subject) return;

    // Create log entry
    const newLog = {
        id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        subjectId: subjectId,
        subjectName: subject.name,
        date: new Date().toISOString().split('T')[0],
        timestamp: Date.now(),
        status: status
    };

    state.logs.push(newLog);
    saveState();
    renderApp();

    showToast(`Marked ${subject.name} as ${status}!`, 'success');
}

// Undo/Delete specific log entry
function undoLog(logId) {
    const logIndex = state.logs.findIndex(log => log.id === logId);
    if (logIndex === -1) return;

    const log = state.logs[logIndex];
    state.logs.splice(logIndex, 1);
    saveState();
    renderApp();

    showToast(`Removed log for ${log.subjectName}`, 'info');
}

// Global modal dialog helpers
let deleteSubjectId = null;

function confirmDeleteSubject(subjectId) {
    deleteSubjectId = subjectId;
    const subject = state.subjects.find(s => s.id === subjectId);
    if (!subject) return;

    document.getElementById('confirm-title').textContent = "Delete Subject";
    document.getElementById('confirm-message').innerHTML = `Are you sure you want to delete <strong>${subject.name}</strong>? All associated history log entries will be lost forever.`;
    document.getElementById('modal-confirm').classList.add('active');
}

function executeDeleteSubject() {
    if (!deleteSubjectId) return;

    // Remove subject
    state.subjects = state.subjects.filter(sub => sub.id !== deleteSubjectId);
    // Remove related logs
    state.logs = state.logs.filter(log => log.subjectId !== deleteSubjectId);

    saveState();
    renderApp();
    
    document.getElementById('modal-confirm').classList.remove('active');
    showToast("Subject deleted successfully.", "error");
    deleteSubjectId = null;
}

// Switch between content views (Dashboard, Subjects, Logs, Analytics)
function switchView(viewId) {
    // Deactivate all views
    document.querySelectorAll('.content-view').forEach(view => {
        view.classList.remove('active-view');
    });
    // Deactivate nav menu links
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });

    // Activate current view
    document.getElementById(`view-${viewId}`).classList.add('active-view');
    
    // Activate current nav
    const activeNav = document.getElementById(`nav-${viewId}`);
    if (activeNav) {
        activeNav.classList.add('active');
    }

    // Render operations related to view if needed
    if (viewId === 'logs') {
        renderLogsView();
    } else if (viewId === 'analytics') {
        renderAnalyticsView();
    }
}

// Close Dropdowns on outside click
function toggleCardDropdown(event, id) {
    event.stopPropagation();
    const dropdown = document.getElementById(`dropdown-${id}`);
    
    // Close other dropdowns
    document.querySelectorAll('.card-options-dropdown').forEach(d => {
        if (d.id !== `dropdown-${id}`) {
            d.classList.remove('active');
        }
    });

    dropdown.classList.toggle('active');
}

// Open modal forms
function openAddSubjectModal() {
    const form = document.getElementById('form-subject');
    form.reset();
    document.getElementById('field-subject-id').value = '';
    document.getElementById('modal-subject-title').textContent = 'Add New Subject';
    document.getElementById('initial-counts-row').style.display = 'grid'; // Show initial inputs
    
    document.getElementById('modal-subject').classList.add('active');
}

function openEditSubjectModal(subjectId) {
    const subject = state.subjects.find(s => s.id === subjectId);
    if (!subject) return;

    document.getElementById('field-subject-id').value = subject.id;
    document.getElementById('field-subject-name').value = subject.name;
    document.getElementById('field-subject-code').value = subject.code || '';
    document.getElementById('field-subject-target').value = subject.target;
    
    // Hide initial inputs as we already have data + log inputs
    document.getElementById('initial-counts-row').style.display = 'none';

    document.getElementById('modal-subject-title').textContent = 'Edit Subject Details';
    document.getElementById('modal-subject').classList.add('active');
}

// Handle Subject Save form submission
function handleSubjectSubmit(event) {
    event.preventDefault();
    
    const id = document.getElementById('field-subject-id').value;
    const name = document.getElementById('field-subject-name').value.trim();
    const code = document.getElementById('field-subject-code').value.trim();
    const target = parseInt(document.getElementById('field-subject-target').value, 10);

    if (id) {
        // Edit flow
        const index = state.subjects.findIndex(s => s.id === id);
        if (index !== -1) {
            state.subjects[index].name = name;
            state.subjects[index].code = code;
            state.subjects[index].target = target;
            showToast(`Updated subject ${name}`, 'success');
        }
    } else {
        // Add flow
        const initialPresent = parseInt(document.getElementById('field-subject-present').value, 10) || 0;
        const initialAbsent = parseInt(document.getElementById('field-subject-absent').value, 10) || 0;
        
        const newSubject = {
            id: 'sub-' + Date.now(),
            name: name,
            code: code,
            target: target,
            initialPresent: initialPresent,
            initialAbsent: initialAbsent
        };
        state.subjects.push(newSubject);
        showToast(`Added subject ${name}`, 'success');
    }

    saveState();
    document.getElementById('modal-subject').classList.remove('active');
    renderApp();
}

// Quick Log Modal manual overrides
function openQuickLogModal() {
    const form = document.getElementById('form-quick-log');
    form.reset();
    
    // Set default date to today
    document.getElementById('log-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('modal-quick-log').classList.add('active');
}

function handleQuickLogSubmit(event) {
    event.preventDefault();
    const subjectId = document.getElementById('log-select-subject').value;
    const date = document.getElementById('log-date').value;
    const status = document.querySelector('input[name="log-status"]:checked').value;
    
    const subject = state.subjects.find(s => s.id === subjectId);
    if (!subject) return;

    // Build timestamp from manual date selection (at current hour)
    const currentHour = new Date();
    const selectedDate = new Date(date);
    selectedDate.setHours(currentHour.getHours(), currentHour.getMinutes(), currentHour.getSeconds());

    const newLog = {
        id: 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        subjectId: subjectId,
        subjectName: subject.name,
        date: date,
        timestamp: selectedDate.getTime(),
        status: status
    };

    state.logs.push(newLog);
    saveState();
    renderApp();
    
    document.getElementById('modal-quick-log').classList.remove('active');
    showToast(`Logged manual ${status} entry for ${subject.name}!`, 'success');
}

// Clear History logs
function handleClearLogs() {
    if (state.logs.length === 0) {
        showToast("No history logs to clear.", "info");
        return;
    }
    
    document.getElementById('confirm-title').textContent = "Clear History";
    document.getElementById('confirm-message').textContent = "Are you sure you want to clear ALL attendance logs? Subjects will reset back to their initial counts.";
    
    // Change execute action temporarily
    const confirmBtn = document.getElementById('btn-confirm-ok');
    const originalOnclick = confirmBtn.onclick;
    
    confirmBtn.onclick = function() {
        state.logs = [];
        saveState();
        renderApp();
        document.getElementById('modal-confirm').classList.remove('active');
        showToast("Attendance history cleared.", "error");
        
        // Restore original click handler
        confirmBtn.onclick = executeDeleteSubject;
    };
    
    document.getElementById('modal-confirm').classList.add('active');
}

// Theme Toggle Mode
function toggleTheme() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    saveState();
    refreshChartsTheme();
    showToast(`Theme switched to ${state.theme} mode`, 'info');
}

// ==========================================================================
// 6. Global DOM Listeners & Document Ready
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initial State Load
    loadState();
    
    // 2. Setup Chart.js global defaults
    Chart.defaults.font.family = 'Outfit';
    
    // 3. Navigation Bindings
    document.getElementById('nav-dashboard').addEventListener('click', (e) => { e.preventDefault(); switchView('dashboard'); });
    document.getElementById('nav-subjects').addEventListener('click', (e) => { e.preventDefault(); switchView('subjects'); });
    document.getElementById('nav-logs').addEventListener('click', (e) => { e.preventDefault(); switchView('logs'); });
    document.getElementById('nav-analytics').addEventListener('click', (e) => { e.preventDefault(); switchView('analytics'); });
    
    document.getElementById('link-view-all-logs').addEventListener('click', (e) => { e.preventDefault(); switchView('logs'); });

    // 4. Modal Triggers
    document.getElementById('btn-add-subject-header').addEventListener('click', openAddSubjectModal);
    document.getElementById('btn-add-subject-empty').addEventListener('click', openAddSubjectModal);
    document.getElementById('btn-add-subject-view').addEventListener('click', openAddSubjectModal);
    document.getElementById('floating-log-btn').addEventListener('click', openQuickLogModal);

    // Modal Close Triggers
    document.getElementById('modal-subject-close').addEventListener('click', () => document.getElementById('modal-subject').classList.remove('active'));
    document.getElementById('btn-cancel-subject').addEventListener('click', () => document.getElementById('modal-subject').classList.remove('active'));
    
    document.getElementById('modal-quick-log-close').addEventListener('click', () => document.getElementById('modal-quick-log').classList.remove('active'));
    document.getElementById('btn-cancel-quick-log').addEventListener('click', () => document.getElementById('modal-quick-log').classList.remove('active'));
    
    document.getElementById('modal-confirm-close').addEventListener('click', () => document.getElementById('modal-confirm').classList.remove('active'));
    document.getElementById('btn-confirm-cancel').addEventListener('click', () => document.getElementById('modal-confirm').classList.remove('active'));

    // 5. Submit Event Listeners
    document.getElementById('form-subject').addEventListener('submit', handleSubjectSubmit);
    document.getElementById('form-quick-log').addEventListener('submit', handleQuickLogSubmit);
    document.getElementById('btn-confirm-ok').addEventListener('click', executeDeleteSubject);
    document.getElementById('btn-clear-all-logs').addEventListener('click', handleClearLogs);

    // 6. Filter Changes
    document.getElementById('subject-filter').addEventListener('change', renderDashboardView);
    document.getElementById('log-status-filter').addEventListener('change', renderLogsView);
    document.getElementById('log-search-input').addEventListener('input', renderLogsView);

    // 7. Theme Toggle Bindings
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

    // 8. General Window Click to dismiss dropdown lists
    window.addEventListener('click', () => {
        document.querySelectorAll('.card-options-dropdown').forEach(dropdown => {
            dropdown.classList.remove('active');
        });
    });

    // 9. Initial Render Run
    renderApp();
});
