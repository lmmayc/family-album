// 主入口文件 - 完整修复版
let isInitialized = false;

// 加载更新日志
async function loadChangelog() {
    const container = document.getElementById('changelogContent');
    if (!container) return;
    
    try {
        const response = await fetch('/api/changelog');
        const data = await response.json();
        
        let html = '<ul style="list-style: none; padding: 0;">';
        const updates = data.updates || [];
        for (const update of updates) {
            html += `
                <li style="margin-bottom: 15px; padding: 10px; background: #0f111a; border-radius: 8px; border-left: 3px solid #3b6eff;">
                    <div style="color: #3b6eff; font-weight: bold;">📅 ${update.date}</div>
                    <div style="color: #FFD966; font-weight: bold; margin: 5px 0;">${escapeHtml(update.title)}</div>
                    <div style="color: #aaa;">${escapeHtml(update.content)}</div>
                </li>
            `;
        }
        html += '</ul>';
        container.innerHTML = html;
    } catch (err) {
        console.error('加载更新日志失败:', err);
        container.innerHTML = '<p style="color: #e74c3c;">加载失败</p>';
    }
}

// 加载日志月份选项
async function loadLogMonths() {
    const select = document.getElementById('logMonthSelect');
    if (!select) return;
    
    try {
        const response = await fetch('/api/logs-months');
        const months = await response.json();
        
        select.innerHTML = '<option value="">选择月份</option>';
        for (const month of months) {
            select.innerHTML += `<option value="${month}">${month}</option>`;
        }
        
        if (months.length > 0) {
            select.value = months[0];
            loadLogs();
        }
    } catch (err) {
        console.error('加载月份失败:', err);
    }
}

// 加载操作日志
async function loadLogs() {
    const select = document.getElementById('logMonthSelect');
    const container = document.getElementById('logsContent');
    if (!select || !container) return;
    
    const month = select.value;
    if (!month) {
        container.innerHTML = '<p>请选择月份</p>';
        return;
    }
    
    try {
        const response = await fetch(`/api/logs/${month}`);
        const logs = await response.json();
        
        if (logs.length === 0) {
            container.innerHTML = '<p>暂无操作日志</p>';
            return;
        }
        
        const typeIcon = {
            'access': '👁️',
            'upload': '📤',
            'delete': '🗑️',
            'login': '🔐'
        };
        
        let html = '';
        for (let i = logs.length - 1; i >= 0; i--) {
            const log = logs[i];
            html += `
                <div class="log-item">
                    <div><span class="log-time">${new Date(log.time).toLocaleString()}</span></div>
                    <div><span class="log-member">${escapeHtml(log.member)}</span> <span class="log-action">${typeIcon[log.type] || '📋'} ${escapeHtml(log.action)}</span></div>
                    ${log.details?.fileName ? `<div style="font-size: 0.75rem; color: #888;">文件: ${escapeHtml(log.details.fileName)}</div>` : ''}
                    ${log.details?.fileCount ? `<div style="font-size: 0.75rem; color: #888;">共 ${log.details.fileCount} 个文件</div>` : ''}
                </div>
            `;
        }
        container.innerHTML = html;
    } catch (err) {
        console.error('加载日志失败:', err);
        container.innerHTML = '<p style="color: #e74c3c;">加载失败</p>';
    }
}

// 初始化帮助弹窗
function initHelpModal() {
    // console.log('初始化帮助弹窗...');
    
    const helpBtn = document.getElementById('helpBtn');
    const modal = document.getElementById('helpModal');
    const closeBtn = modal?.querySelector('.modal-close');
    
    if (!helpBtn) {
        console.error('找不到帮助按钮');
        return;
    }
    
    if (!modal) {
        console.error('找不到帮助弹窗');
        return;
    }
    
    // 打开弹窗
    helpBtn.onclick = async () => {
        // console.log('点击帮助按钮');
        modal.style.display = 'flex';
        await loadChangelog();
        await loadLogMonths();
    };
    
    // 关闭弹窗
    if (closeBtn) {
        closeBtn.onclick = () => {
            modal.style.display = 'none';
        };
    }
    
    // 点击背景关闭
    modal.onclick = (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    };
    
    // 标签切换
    const tabs = document.querySelectorAll('.help-tab');
    tabs.forEach(tab => {
        tab.onclick = () => {
            const tabName = tab.dataset.tab;
            tabs.forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.help-content').forEach(c => c.classList.remove('active'));
            tab.classList.add('active');
            const contentId = `tab${tabName.charAt(0).toUpperCase() + tabName.slice(1)}`;
            const content = document.getElementById(contentId);
            if (content) content.classList.add('active');
            
            if (tabName === 'logs') {
                loadLogs();
            }
        };
    });
    
    // 刷新日志按钮
    const refreshLogsBtn = document.getElementById('refreshLogsBtn');
    if (refreshLogsBtn) {
        refreshLogsBtn.onclick = () => {
            loadLogs();
        };
    }
    
    // console.log('帮助弹窗初始化完成');
}

document.addEventListener('DOMContentLoaded', async () => {
    if (isInitialized) return;
    isInitialized = true;
    
    // console.log('DOM 加载完成，初始化家庭相册...');
    
    // 等待一小段时间确保所有元素都渲染完成
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // 初始化家庭成员选择器
    if (typeof initFamilyMembers === 'function') {
        initFamilyMembers();
    }
    
    // 初始化上传功能
    if (typeof initUpload === 'function') {
        initUpload();
    }
    
    // 初始化查看器
    if (typeof initViewer === 'function') {
        initViewer();
    }
    
    // 添加图标放大样式
    if (typeof addLargeIconStyles === 'function') {
        addLargeIconStyles();
    }
    
    // 初始化帮助弹窗
    initHelpModal();
    
    // 绑定工具栏按钮
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) {
        refreshBtn.onclick = async () => {
            refreshBtn.disabled = true;
            refreshBtn.innerText = '⏳ 刷新中...';
            try {
                if (typeof refreshGallery === 'function') {
                    await refreshGallery();
                }
            } finally {
                refreshBtn.disabled = false;
                refreshBtn.innerText = '🔄 刷新';
            }
        };
    }
    
    const moveAllBtn = document.getElementById('moveAllBtn');
    if (moveAllBtn) {
        moveAllBtn.onclick = async () => {
            moveAllBtn.disabled = true;
            moveAllBtn.innerText = '⏳ 移动中...';
            try {
                const response = await fetch('/api/move-all', { method: 'POST' });
                const result = await response.json();
                showToast(`✅ 移动了 ${result.movedCount} 个文件`);
                if (typeof refreshGallery === 'function') {
                    await refreshGallery();
                }
            } catch (err) {
                showToast('❌ 移动失败');
            } finally {
                moveAllBtn.disabled = false;
                moveAllBtn.innerText = '📁 一键移动';
            }
        };
    }
    
    const switchUserBtn = document.getElementById('switchUserBtn');
    if (switchUserBtn) {
        switchUserBtn.onclick = () => {
            if (typeof logout === 'function') logout();
            if (typeof showLoginScreen === 'function') showLoginScreen();
            const mainApp = document.getElementById('mainApp');
            if (mainApp) mainApp.style.display = 'none';
        };
    }
    
    // 尝试自动登录
    if (typeof tryAutoLogin === 'function' && tryAutoLogin()) {
        if (typeof hideLoginScreen === 'function') hideLoginScreen();
        const mainApp = document.getElementById('mainApp');
        if (mainApp) mainApp.style.display = 'block';
        
        // 创建筛选栏
        if (typeof createFilterBar === 'function') {
            createFilterBar();
        }
        
        // 加载照片墙
        if (typeof loadGallery === 'function') {
            await loadGallery();
        }
        
        // 移除 observer 相关代码，使用更简单的方式
        // 照片墙更新后，日期选择器已经在 loadGallery 中初始化
        
    } else {
        if (typeof showLoginScreen === 'function') showLoginScreen();
    }
    
    // console.log('初始化完成');
});

// 导出全局函数
window.loadGallery = loadGallery;
window.refreshGallery = refreshGallery;
window.showToast = showToast;