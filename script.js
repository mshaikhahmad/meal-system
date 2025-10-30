// === دوال التشفير الآمن ===
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function verifyPassword(plainPassword, hashedPassword) {
    const hashedInput = await hashPassword(plainPassword);
    return hashedInput === hashedPassword;
}

// === المتغيرات العامة ===
let currentUser = null;
let users = JSON.parse(localStorage.getItem('mealUsers')) || [
    { 
        id: 1, 
        username: "admin", 
        password: "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9", // كلمة المرور: 123456
        role: "admin", 
        projectId: null 
    }
];
let projects = JSON.parse(localStorage.getItem('mealProjects')) || [];
let activityTypes = JSON.parse(localStorage.getItem('mealActivityTypes')) || [
    { id: 1, name: "تقييم احتياج" },
    { id: 2, name: "تسجيل وتحقق" },
    { id: 3, name: "تقييم خط الاساس Baseline" },
    { id: 4, name: "مراقبة بعد التوزيع" },
    { id: 5, name: "مراقبة بعد التدخل" },
    { id: 6, name: "تقييم أسواق" },
    { id: 7, name: "مراقبة أسعار" },
    { id: 8, name: "مراقبة توزيع/صرف" },
    { id: 9, name: "تقييم خط النهاية Endline" },
    { id: 10, name: "مراقبة نشاط" },
    { id: 11, name: "تقييم نشاط" },
    { id: 12, name: "تقييم نهائي" },
    { id: 13, name: "مراقبة/تقييم طرف ثالث" }
];
let activities = JSON.parse(localStorage.getItem('mealActivities')) || [];
let auditLog = JSON.parse(localStorage.getItem('mealAuditLog')) || [];

// === دوال الحفظ ===
function saveData() {
    localStorage.setItem('mealUsers', JSON.stringify(users));
    localStorage.setItem('mealProjects', JSON.stringify(projects));
    localStorage.setItem('mealActivityTypes', JSON.stringify(activityTypes));
    localStorage.setItem('mealActivities', JSON.stringify(activities));
    localStorage.setItem('mealAuditLog', JSON.stringify(auditLog));
}

// === سجل الأنشطة ===
function addToAuditLog(action, details) {
    const logEntry = {
        id: Date.now(),
        userId: currentUser?.id || null,
        username: currentUser?.username || 'غير معروف',
        action,
        details,
        timestamp: new Date().toISOString()
    };
    auditLog.push(logEntry);
    saveData();
}

// === عرض لوحة التحكم ===
function showDashboard() {
    const loginSection = document.getElementById('loginSection');
    const dashboardSection = document.getElementById('dashboardSection');
    const currentUserEl = document.getElementById('currentUser');
    
    if (loginSection) loginSection.classList.add('hidden');
    if (dashboardSection) dashboardSection.classList.remove('hidden');
    if (currentUserEl) {
        currentUserEl.innerHTML = 
            `مرحباً، <strong>${currentUser.username}</strong> (${currentUser.role === 'admin' ? 'مدير عام' : currentUser.role})`;
    }
    
    // إخفاء أزرار التنقل حسب الصلاحيات
    const tabs = {
        'users': currentUser.role === 'admin',
        'reports': currentUser.role !== 'مراقب',
        'export': currentUser.role !== 'مراقب',
        'projects': ['admin', 'مدير', 'مسؤول_مشروع'].includes(currentUser.role),
        'activityTypes': ['admin', 'مدير', 'مسؤول_مشروع'].includes(currentUser.role),
        'activities': true
    };
    
    Object.keys(tabs).forEach(tabId => {
        const btn = document.querySelector(`button[data-tab="${tabId}"]`);
        if (btn) {
            btn.style.display = tabs[tabId] ? 'block' : 'none';
        }
    });
    
    // عرض أول تبويب متاح
    const firstVisibleTab = Object.keys(tabs).find(tab => tabs[tab]);
    if (firstVisibleTab) {
        showTab(firstVisibleTab);
    }
}

// === عرض تبويب محدد ===
function showTab(tabId) {
    // إخفاء جميع التبويبات
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.add('hidden');
    });
    
    // إظهار التبويب المطلوب
    const tab = document.getElementById(tabId);
    if (tab) {
        tab.classList.remove('hidden');
        
        // تحديث المحتوى
        switch(tabId) {
            case 'projects': renderProjects(); break;
            case 'activityTypes': renderActivityTypes(); break;
            case 'activities': 
                renderActivities();
                renderProjectDropdown();
                renderActivityTypeDropdown();
                break;
            case 'users': renderUsers(); break;
            case 'reports': renderReports(); break;
        }
    }
}

// === إدارة المشاريع ===
function renderProjects() {
    const list = document.getElementById('projectsList');
    if (!list) return;
    
    list.innerHTML = projects.length ? '' : '<p>لا يوجد مشاريع بعد.</p>';
    
    projects.forEach(project => {
        const div = document.createElement('div');
        div.className = 'project-card';
        div.innerHTML = `
            <strong>الرمز:</strong> ${project.code}<br>
            <strong>الاسم:</strong> ${project.name}<br>
            <strong>الفترة:</strong> ${project.startDate || '-'} إلى ${project.endDate || '-'}
            <div style="margin-top:10px;">
                <button onclick="editProject(${project.id})">تعديل</button>
                <button onclick="deleteProject(${project.id})">حذف</button>
            </div>
        `;
        list.appendChild(div);
    });
}

function addProject(code, name, startDate, endDate) {
    const newProject = { id: Date.now(), code, name, startDate, endDate };
    projects.push(newProject);
    saveData();
    addToAuditLog('إضافة مشروع', `اسم المشروع: ${name}`);
}

function updateProject(id, code, name, startDate, endDate) {
    const project = projects.find(p => p.id == id);
    if (project) {
        project.code = code;
        project.name = name;
        project.startDate = startDate;
        project.endDate = endDate;
        saveData();
        addToAuditLog('تعديل مشروع', `معرف المشروع: ${id}`);
    }
}

function deleteProject(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المشروع وجميع أنشطته؟')) return;
    projects = projects.filter(p => p.id != id);
    activities = activities.filter(a => a.projectId != id);
    saveData();
    addToAuditLog('حذف مشروع', `معرف المشروع: ${id}`);
    renderProjects();
    renderProjectDropdown();
}

window.editProject = function(id) {
    const project = projects.find(p => p.id == id);
    if (!project) return;
    
    const editProjectId = document.getElementById('editProjectId');
    const projectCode = document.getElementById('projectCode');
    const projectName = document.getElementById('projectName');
    const projectStartDate = document.getElementById('projectStartDate');
    const projectEndDate = document.getElementById('projectEndDate');
    const projectForm = document.getElementById('projectForm');
    
    if (editProjectId) editProjectId.value = project.id;
    if (projectCode) projectCode.value = project.code;
    if (projectName) projectName.value = project.name;
    if (projectStartDate) projectStartDate.value = project.startDate || '';
    if (projectEndDate) projectEndDate.value = project.endDate || '';
    if (projectForm) projectForm.classList.remove('hidden');
};

// === أنواع الأنشطة ===
function renderActivityTypes() {
    const list = document.getElementById('activityTypesList');
    if (!list) return;
    
    list.innerHTML = activityTypes.length ? '' : '<p>لا يوجد أنواع أنشطة بعد.</p>';
    
    activityTypes.forEach(type => {
        const div = document.createElement('div');
        div.className = 'activity-card';
        div.innerHTML = `
            ${type.name}
            <button onclick="deleteActivityType(${type.id})" style="float:left;">حذف</button>
        `;
        list.appendChild(div);
    });
}

function addActivityType(name) {
    const newType = { id: Date.now(), name };
    activityTypes.push(newType);
    saveData();
    addToAuditLog('إضافة نوع نشاط', `الاسم: ${name}`);
}

function deleteActivityType(id) {
    if (!confirm('هل أنت متأكد من حذف هذا النوع؟')) return;
    activityTypes = activityTypes.filter(t => t.id != id);
    saveData();
    addToAuditLog('حذف نوع نشاط', `المعرف: ${id}`);
    renderActivityTypes();
    renderActivityTypeDropdown();
}

// === القوائم المنسدلة ===
function renderProjectDropdown() {
    const select = document.getElementById('projectId');
    if (!select) return;
    
    select.innerHTML = '<option value="">اختر المشروع</option>';
    projects.forEach(project => {
        const option = document.createElement('option');
        option.value = project.id;
        option.textContent = `${project.code} - ${project.name}`;
        select.appendChild(option);
    });
}

function renderActivityTypeDropdown() {
    const select = document.getElementById('activityTypeId');
    if (!select) return;
    
    select.innerHTML = '<option value="">اختر نوع النشاط</option>';
    activityTypes.forEach(type => {
        const option = document.createElement('option');
        option.value = type.id;
        option.textContent = type.name;
        select.appendChild(option);
    });
}

// === الأنشطة اليومية ===
function addActivity(projectId, activityTypeId, date, surveysDone, governorate, district, subDistrict, village, notes, userId) {
    const newActivity = {
        id: Date.now(),
        projectId,
        activityTypeId,
        date,
        surveysDone: parseInt(surveysDone) || 0,
        governorate: governorate || '',
        district: district || '',
        subDistrict: subDistrict || '',
        village: village || '',
        notes: notes || '',
        userId,
        timestamp: new Date().toISOString()
    };
    activities.push(newActivity);
    saveData();
    addToAuditLog('إضافة نشاط', `التاريخ: ${date}, المشروع: ${projectId}`);
}

function renderActivities() {
    const list = document.getElementById('activitiesList');
    if (!list) return;
    
    let userActivities = [];
    if (currentUser.role === 'admin' || currentUser.role === 'مدير') {
        userActivities = [...activities];
    } else if (currentUser.role === 'مسؤول_مشروع') {
        userActivities = activities.filter(act => {
            if (act.userId === currentUser.id) return true;
            return act.projectId === currentUser.projectId;
        });
    } else if (currentUser.role === 'مراقب') {
        userActivities = activities.filter(act => act.userId === currentUser.id);
    }
    
    list.innerHTML = userActivities.length ? '' : '<p>لا يوجد أنشطة بعد.</p>';
    
    userActivities.forEach(act => {
        const user = users.find(u => u.id == act.userId);
        const project = projects.find(p => p.id == act.projectId);
        const activityType = activityTypes.find(t => t.id == act.activityTypeId);
        
        const div = document.createElement('div');
        div.className = 'activity-card';
        div.innerHTML = `
            <strong>المشروع:</strong> ${project ? project.code : 'غير محدد'}<br>
            <strong>نوع النشاط:</strong> ${activityType ? activityType.name : 'غير محدد'}<br>
            <strong>التاريخ:</strong> ${new Date(act.date).toLocaleDateString('ar-EG')}<br>
            <strong>عدد الاستبيانات:</strong> ${act.surveysDone}<br>
            <strong>الموقع:</strong> ${act.governorate || '-'}, ${act.district || '-'}, ${act.subDistrict || '-'}, ${act.village || '-'}<br>
            <strong>الملاحظات:</strong> ${act.notes || '-'}<br>
            <strong>المستخدم:</strong> ${user ? user.username : 'محذوف'}<br>
            <small>أضيف في: ${new Date(act.timestamp).toLocaleString('ar-EG')}</small>
            <button onclick="deleteActivity(${act.id})" style="margin-top:10px;">حذف</button>
        `;
        list.appendChild(div);
    });
}

function deleteActivity(id) {
    if (!confirm('هل أنت متأكد من حذف هذا النشاط؟')) return;
    activities = activities.filter(a => a.id != id);
    saveData();
    addToAuditLog('حذف نشاط', `المعرف: ${id}`);
    renderActivities();
}

// === إدارة المستخدمين ===
async function addUser(username, password, role, projectId = null) {
    const hashedPassword = await hashPassword(password);
    const newUser = { 
        id: Date.now(), 
        username, 
        password: hashedPassword,
        role,
        projectId 
    };
    users.push(newUser);
    saveData();
    addToAuditLog('إضافة مستخدم', `اسم المستخدم: ${username}, الدور: ${role}`);
    return newUser;
}

function renderUsers() {
    if (currentUser.role !== 'admin') return;
    
    const list = document.getElementById('usersList');
    if (!list) return;
    
    list.innerHTML = '';
    
    users.forEach(user => {
        if (user.username === 'admin') return;
        
        const project = projects.find(p => p.id == user.projectId);
        
        const div = document.createElement('div');
        div.className = 'user-card';
        div.innerHTML = `
            <strong>${user.username}</strong> (${user.role})
            ${project ? `<br><small>المشروع: ${project.name}</small>` : ''}
            <button onclick="deleteUser(${user.id})" style="float:left;">حذف</button>
        `;
        list.appendChild(div);
    });
}

function deleteUser(id) {
    if (id === 1) {
        alert('لا يمكن حذف الحساب الافتراضي لأسباب أمنية');
        return;
    }
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟')) return;
    users = users.filter(u => u.id != id);
    saveData();
    addToAuditLog('حذف مستخدم', `معرف المستخدم: ${id}`);
    renderUsers();
}

// === تغيير كلمة المرور ===
document.getElementById('changePasswordForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    if (newPassword !== confirmPassword) {
        alert('كلمتا المرور غير متطابقتين');
        return;
    }
    
    const isCurrentValid = await verifyPassword(currentPassword, currentUser.password);
    if (!isCurrentValid) {
        alert('كلمة المرور الحالية غير صحيحة');
        return;
    }
    
    const newHash = await hashPassword(newPassword);
    currentUser.password = newHash;
    
    const userIndex = users.findIndex(u => u.id === currentUser.id);
    if (userIndex !== -1) {
        users[userIndex].password = newHash;
        saveData();
        addToAuditLog('تغيير كلمة المرور', 'تم تغيير كلمة المرور');
        alert('تم تغيير كلمة المرور بنجاح');
        this.reset();
        document.getElementById('changePasswordForm').classList.add('hidden');
    }
});

// === التقارير المحسّنة ===
function renderReports() {
    const content = document.getElementById('reportsContent');
    if (!content) return;
    
    // تحميل الفلاتر
    loadReportFilters();
    
    // عرض التقارير الافتراضية
    showDailyReport();
    showMonthlyReport();
}

function loadReportFilters() {
    // مشاريع
    const projectFilter = document.getElementById('reportProjectFilter');
    if (projectFilter) {
        projectFilter.innerHTML = '<option value="">جميع المشاريع</option>';
        const uniqueProjects = [...new Set(activities.map(a => {
            const p = projects.find(p => p.id == a.projectId);
            return p ? p.name : null;
        }).filter(Boolean))];
        
        uniqueProjects.forEach(projectName => {
            const option = document.createElement('option');
            option.value = projectName;
            option.textContent = projectName;
            projectFilter.appendChild(option);
        });
    }
    
    // أنواع الأنشطة
    const activityTypeFilter = document.getElementById('reportActivityTypeFilter');
    if (activityTypeFilter) {
        activityTypeFilter.innerHTML = '<option value="">جميع أنواع الأنشطة</option>';
        const uniqueTypes = [...new Set(activities.map(a => {
            const t = activityTypes.find(t => t.id == a.activityTypeId);
            return t ? t.name : null;
        }).filter(Boolean))];
        
        uniqueTypes.forEach(typeName => {
            const option = document.createElement('option');
            option.value = typeName;
            option.textContent = typeName;
            activityTypeFilter.appendChild(option);
        });
    }
    
    // المحافظات
    const governorateFilter = document.getElementById('reportGovernorateFilter');
    if (governorateFilter) {
        governorateFilter.innerHTML = '<option value="">جميع المحافظات</option>';
        const uniqueGovernorates = [...new Set(activities
            .map(a => a.governorate)
            .filter(g => g && g !== '-'))];
        
        uniqueGovernorates.forEach(gov => {
            const option = document.createElement('option');
            option.value = gov;
            option.textContent = gov;
            governorateFilter.appendChild(option);
        });
    }
    
    // المناطق
    const districtFilter = document.getElementById('reportDistrictFilter');
    if (districtFilter) {
        districtFilter.innerHTML = '<option value="">جميع المناطق</option>';
        const uniqueDistricts = [...new Set(activities
            .map(a => a.district)
            .filter(d => d && d !== '-'))];
        
        uniqueDistricts.forEach(dist => {
            const option = document.createElement('option');
            option.value = dist;
            option.textContent = dist;
            districtFilter.appendChild(option);
        });
    }
    
    // تطبيق الفلاتر
    const applyFiltersBtn = document.getElementById('applyReportFilters');
    if (applyFiltersBtn) {
        applyFiltersBtn.onclick = applyReportFilters;
    }
}

function applyReportFilters() {
    showDailyReport();
    showMonthlyReport();
}

function getFilteredActivities() {
    let reportActivities = [];
    
    if (currentUser.role === 'admin' || currentUser.role === 'مدير') {
        reportActivities = [...activities];
    } 
    else if (currentUser.role === 'مسؤول_مشروع') {
        reportActivities = activities.filter(act => {
            if (act.userId === currentUser.id) return true;
            return act.projectId === currentUser.projectId;
        });
    } 
    else if (currentUser.role === 'مراقب') {
        reportActivities = activities.filter(act => act.userId === currentUser.id);
    }
    
    const projectFilter = document.getElementById('reportProjectFilter')?.value;
    const activityTypeFilter = document.getElementById('reportActivityTypeFilter')?.value;
    const governorateFilter = document.getElementById('reportGovernorateFilter')?.value;
    const districtFilter = document.getElementById('reportDistrictFilter')?.value;
    
    if (projectFilter) {
        reportActivities = reportActivities.filter(act => {
            const project = projects.find(p => p.id == act.projectId);
            return project && project.name === projectFilter;
        });
    }
    
    if (activityTypeFilter) {
        reportActivities = reportActivities.filter(act => {
            const type = activityTypes.find(t => t.id == act.activityTypeId);
            return type && type.name === activityTypeFilter;
        });
    }
    
    if (governorateFilter) {
        reportActivities = reportActivities.filter(act => 
            act.governorate === governorateFilter
        );
    }
    
    if (districtFilter) {
        reportActivities = reportActivities.filter(act => 
            act.district === districtFilter
        );
    }
    
    return reportActivities;
}

function showDailyReport() {
    const today = new Date().toISOString().split('T')[0];
    const dailyActivities = getFilteredActivities().filter(a => a.date === today);
    
    const dailySection = document.getElementById('dailyReportSection') || 
        createReportSection('dailyReportSection', 'التقرير اليومي');
    
    if (!dailySection) return;
    
    if (dailyActivities.length === 0) {
        dailySection.innerHTML = '<h3>التقرير اليومي</h3><p>لا يوجد أنشطة اليوم.</p>';
        return;
    }
    
    let dailyHTML = `<h3>التقرير اليومي</h3>`;
    dailyHTML += `<h4>التاريخ: ${new Date(today).toLocaleDateString('ar-EG')}</h4>`;
    dailyHTML += '<table class="report-table">';
    dailyHTML += `
        <thead>
            <tr>
                <th>اسم المشروع</th>
                <th>نوع النشاط</th>
                <th>المحافظة</th>
                <th>المنطقة</th>
                <th>الناحية</th>
                <th>القرية</th>
                <th>عدد الاستبيانات</th>
                <th>المستخدم</th>
            </tr>
        </thead>
        <tbody>
    `;
    
    dailyActivities.forEach(act => {
        const project = projects.find(p => p.id == act.projectId);
        const activityType = activityTypes.find(t => t.id == act.activityTypeId);
        const user = users.find(u => u.id == act.userId);
        
        dailyHTML += `
            <tr>
                <td>${project ? project.name : 'غير محدد'}</td>
                <td>${activityType ? activityType.name : 'غير محدد'}</td>
                <td>${act.governorate || '-'}</td>
                <td>${act.district || '-'}</td>
                <td>${act.subDistrict || '-'}</td>
                <td>${act.village || '-'}</td>
                <td>${act.surveysDone}</td>
                <td>${user ? user.username : 'محذوف'}</td>
            </tr>
        `;
    });
    
    dailyHTML += '</tbody></table>';
    
    const totalSurveys = dailyActivities.reduce((sum, act) => sum + act.surveysDone, 0);
    dailyHTML += `<div class="report-total">إجمالي الاستبيانات: ${totalSurveys}</div>`;
    
    dailySection.innerHTML = dailyHTML;
}

function showMonthlyReport() {
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    const monthlyActivities = getFilteredActivities().filter(a => {
        const activityDate = new Date(a.date);
        return activityDate.getFullYear() == currentYear && activityDate.getMonth() == currentMonth - 1;
    });
    
    const monthlySection = document.getElementById('monthlyReportSection') || 
        createReportSection('monthlyReportSection', 'التقرير الشهري');
    
    if (!monthlySection) return;
    
    if (monthlyActivities.length === 0) {
        monthlySection.innerHTML = '<h3>التقرير الشهري</h3><p>لا يوجد أنشطة هذا الشهر.</p>';
        return;
    }
    
    let monthlyHTML = `<h3>التقرير الشهري</h3>`;
    monthlyHTML += `<h4>الشهر: ${currentYear}-${currentMonth}</h4>`;
    monthlyHTML += '<table class="report-table">';
    monthlyHTML += `
        <thead>
            <tr>
                <th>اسم المشروع</th>
                <th>نوع النشاط</th>
                <th>المحافظة</th>
                <th>المنطقة</th>
                <th>عدد الأنشطة</th>
                <th>إجمالي الاستبيانات</th>
            </tr>
        </thead>
        <tbody>
    `;
    
    const projectsMap = {};
    monthlyActivities.forEach(act => {
        const projectId = act.projectId || 'غير محدد';
        const project = projects.find(p => p.id == projectId) || { name: 'غير محدد' };
        
        if (!projectsMap[project.name]) {
            projectsMap[project.name] = {};
        }
        
        const typeId = act.activityTypeId;
        const type = activityTypes.find(t => t.id == typeId) || { name: 'غير محدد' };
        
        if (!projectsMap[project.name][type.name]) {
            projectsMap[project.name][type.name] = {
                count: 0,
                surveys: 0,
                governorate: act.governorate || '-',
                district: act.district || '-'
            };
        }
        
        projectsMap[project.name][type.name].count++;
        projectsMap[project.name][type.name].surveys += act.surveysDone;
    });
    
    Object.entries(projectsMap).forEach(([projectName, types]) => {
        Object.entries(types).forEach(([typeName, data]) => {
            monthlyHTML += `
                <tr>
                    <td>${projectName}</td>
                    <td>${typeName}</td>
                    <td>${data.governorate}</td>
                    <td>${data.district}</td>
                    <td>${data.count}</td>
                    <td>${data.surveys}</td>
                </tr>
            `;
        });
    });
    
    monthlyHTML += '</tbody></table>';
    
    const grandTotal = monthlyActivities.reduce((sum, act) => sum + act.surveysDone, 0);
    monthlyHTML += `<div class="report-grand-total">الإجمالي العام: ${grandTotal} استبيان</div>`;
    
    monthlySection.innerHTML = monthlyHTML;
}

function createReportSection(id, title) {
    const reportsContent = document.getElementById('reportsContent');
    if (!reportsContent) return null;
    
    const section = document.createElement('div');
    section.id = id;
    reportsContent.appendChild(section);
    return section;
}

// === التصدير ===
function exportToExcel(data, fileName) {
    if (typeof XLSX === 'undefined') {
        alert('فشل تحميل مكتبة التصدير');
        return;
    }
    
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "البيانات");
    XLSX.writeFile(workbook, fileName + ".xlsx");
}

// === التهيئة الآمنة ===
document.addEventListener('DOMContentLoaded', () => {
    // تسجيل الدخول
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const username = document.getElementById('username').value.trim();
            const password = document.getElementById('password').value;
            const errorEl = document.getElementById('loginError');
            
            // إخفاء رسالة الخطأ السابقة
            if (errorEl) {
                errorEl.textContent = '';
                errorEl.style.display = 'none';
            }
            
            const user = users.find(u => u.username === username);
            
            if (user) {
                const isPasswordValid = await verifyPassword(password, user.password);
                if (isPasswordValid) {
                    currentUser = user;
                    showDashboard();
                    return;
                }
            }
            
            // عرض رسالة خطأ
            if (errorEl) {
                errorEl.textContent = 'اسم المستخدم أو كلمة المرور غير صحيحة';
                errorEl.style.display = 'block';
            }
        });
    }

    // مسح رسالة الخطأ عند الكتابة
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const errorEl = document.getElementById('loginError');

    if (usernameInput && errorEl) {
        usernameInput.addEventListener('input', () => {
            errorEl.style.display = 'none';
        });
    }

    if (passwordInput && errorEl) {
        passwordInput.addEventListener('input', () => {
            errorEl.style.display = 'none';
        });
    }

    // إظهار/إخفاء كلمة المرور
    const togglePassword = document.getElementById('togglePassword');
    if (togglePassword) {
        togglePassword.addEventListener('click', function() {
            const passwordField = document.getElementById('password');
            const type = passwordField.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordField.setAttribute('type', type);
            this.textContent = type === 'password' ? '👁️' : '🔒';
        });
    }

    // شريط التنقل
    const sidebarButtons = document.querySelectorAll('[data-tab]');
    sidebarButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            showTab(btn.dataset.tab);
        });
    });

    // تسجيل الخروج
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            currentUser = null;
            const loginSection = document.getElementById('loginSection');
            const dashboardSection = document.getElementById('dashboardSection');
            if (loginSection) loginSection.classList.remove('hidden');
            if (dashboardSection) dashboardSection.classList.add('hidden');
            const username = document.getElementById('username');
            const password = document.getElementById('password');
            const loginError = document.getElementById('loginError');
            if (username) username.value = '';
            if (password) password.value = '';
            if (loginError) loginError.textContent = '';
        });
    }

    // === عند تغيير دور المستخدم ===
    const userRole = document.getElementById('userRole');
    if (userRole) {
        userRole.addEventListener('change', function() {
            const projectField = document.getElementById('userProject');
            if (!projectField) return;
            
            if (this.value === 'مسؤول_مشروع') {
                projectField.style.display = 'block';
                projectField.required = true;
                // تحميل مشاريع كخيارات
                projectField.innerHTML = '<option value="">اختر المشروع</option>';
                projects.forEach(project => {
                    const option = document.createElement('option');
                    option.value = project.id;
                    option.textContent = project.name;
                    projectField.appendChild(option);
                });
            } else {
                projectField.style.display = 'none';
                projectField.required = false;
                projectField.innerHTML = '';
            }
        });
    }

    // === عند إضافة مستخدم ===
    const addUserForm = document.getElementById('addUserForm');
    if (addUserForm) {
        addUserForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            if (currentUser.role !== 'admin') return;
            
            const username = document.getElementById('newUsername').value.trim();
            const password = document.getElementById('userPassword').value; // تغيير هنا
            const role = document.getElementById('userRole').value;
            const projectId = document.getElementById('userProject')?.value || null;
            
            if (!username || !password || !role) {
                alert('يرجى تعبئة جميع الحقول المطلوبة');
                return;
            }
            
            if (users.some(u => u.username === username)) {
                alert('اسم المستخدم موجود بالفعل');
                return;
            }
            
            await addUser(username, password, role, projectId);
            renderUsers();
            this.reset();
            document.getElementById('userProject').style.display = 'none';
        });
    }

    // نماذج المشاريع
    const addProjectBtn = document.getElementById('addProjectBtn');
    if (addProjectBtn) {
        addProjectBtn.addEventListener('click', () => {
            document.getElementById('projectForm').classList.remove('hidden');
            document.getElementById('editProjectId').value = '';
            document.getElementById('projectCode').value = '';
            document.getElementById('projectName').value = '';
            document.getElementById('projectStartDate').value = '';
            document.getElementById('projectEndDate').value = '';
        });
    }

    const saveProjectBtn = document.getElementById('saveProjectBtn');
    if (saveProjectBtn) {
        saveProjectBtn.addEventListener('click', () => {
            const code = document.getElementById('projectCode').value.trim();
            const name = document.getElementById('projectName').value.trim();
            const startDate = document.getElementById('projectStartDate').value;
            const endDate = document.getElementById('projectEndDate').value;
            
            if (!code || !name) {
                alert('يرجى إدخال رمز المشروع واسمه');
                return;
            }
            
            const editId = document.getElementById('editProjectId').value;
            if (editId) {
                updateProject(editId, code, name, startDate, endDate);
            } else {
                addProject(code, name, startDate, endDate);
            }
            
            document.getElementById('projectForm').classList.add('hidden');
            renderProjects();
        });
    }

    const cancelProjectBtn = document.getElementById('cancelProjectBtn');
    if (cancelProjectBtn) {
        cancelProjectBtn.addEventListener('click', () => {
            document.getElementById('projectForm').classList.add('hidden');
        });
    }

    // نماذج أنواع الأنشطة
    const addActivityTypeForm = document.getElementById('addActivityTypeForm');
    if (addActivityTypeForm) {
        addActivityTypeForm.addEventListener('submit', function(e) {
            e.preventDefault();
            const name = document.getElementById('newActivityType').value.trim();
            if (!name) return alert('يرجى إدخال اسم نوع النشاط');
            addActivityType(name);
            renderActivityTypes();
            renderActivityTypeDropdown();
            this.reset();
        });
    }

    // نماذج الأنشطة اليومية
    const addActivityForm = document.getElementById('addActivityForm');
    if (addActivityForm) {
        addActivityForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const projectId = document.getElementById('projectId').value;
            const activityTypeId = document.getElementById('activityTypeId').value;
            const date = document.getElementById('activityDate').value;
            const surveysDone = document.getElementById('surveysDone').value;
            const governorate = document.getElementById('governorate').value.trim();
            const district = document.getElementById('district').value.trim();
            const subDistrict = document.getElementById('subDistrict').value.trim();
            const village = document.getElementById('village').value.trim();
            const notes = document.getElementById('notes').value;
            
            if (!projectId || !activityTypeId || !date) {
                alert('يرجى تعبئة الحقول المطلوبة');
                return;
            }
            
            addActivity(
                projectId, 
                activityTypeId, 
                date, 
                surveysDone, 
                governorate, 
                district, 
                subDistrict, 
                village, 
                notes, 
                currentUser.id
            );
            renderActivities();
            this.reset();
        });
    }

    // التصدير
    const exportActivitiesBtn = document.getElementById('exportActivitiesBtn');
    if (exportActivitiesBtn) {
        exportActivitiesBtn.addEventListener('click', () => {
            if (activities.length === 0) {
                alert('لا يوجد أنشطة للتصدير');
                return;
            }
            
            const exportData = activities.map(act => {
                const user = users.find(u => u.id == act.userId);
                const project = projects.find(p => p.id == act.projectId);
                const activityType = activityTypes.find(t => t.id == act.activityTypeId);
                return {
                    "التاريخ": new Date(act.date).toLocaleDateString('ar-EG'),
                    "المشروع": project ? project.name : '-',
                    "نوع النشاط": activityType ? activityType.name : '-',
                    "عدد الاستبيانات": act.surveysDone,
                    "المحافظة": act.governorate || '-',
                    "المنطقة": act.district || '-',
                    "الناحية": act.subDistrict || '-',
                    "القرية": act.village || '-',
                    "الملاحظات": act.notes || '-',
                    "المستخدم": user ? user.username : 'محذوف',
                    "الوقت": new Date(act.timestamp).toLocaleString('ar-EG')
                };
            });
            
            exportToExcel(exportData, "أنشطة_MEAL");
        });
    }

    // تحميل القوائم المنسدلة
    renderProjectDropdown();
    renderActivityTypeDropdown();
});

hashPassword("admin123").then(hash => {
    console.log("هاش كلمة المرور admin12:", hash);
});