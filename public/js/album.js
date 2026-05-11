// 文件: public/js/album.js - 修复版
(function() {
    const API_BASE = '/api';
    
    const photoWallEl = document.getElementById('photoWall');
    const statsBadge = document.getElementById('statsBadge');
    const uploadBtn = document.getElementById('uploadBtn');
    const refreshBtn = document.getElementById('refreshBtn');
    const moveAllBtn = document.getElementById('moveAllBtn');
    const fileInput = document.getElementById('fileInput');
    
    let allPhotos = [];
    
    function showToast(msg, duration = 3000) {
        let toast = document.querySelector('.toast-message');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast-message';
            document.body.appendChild(toast);
        }
        toast.innerText = msg;
        toast.style.opacity = '1';
        setTimeout(() => toast.style.opacity = '0', duration);
    }
    
    function formatFileSize(bytes) {
        if (!bytes) return '';
        if (bytes < 1024) return bytes + 'B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
        return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
    }
    
    // 安全获取日期字符串
    function getSafeDate(date) {
        if (!date) return '未知日期';
        if (typeof date === 'string') return date;
        if (typeof date === 'object' && date.year) {
            return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
        }
        return String(date);
    }
    
    async function loadPhotos() {
        try {
            photoWallEl.innerHTML = '<div class="loading">🖼️ 加载照片中...</div>';
            
            const response = await fetch(`${API_BASE}/photos`);
            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`HTTP ${response.status}: ${errorText}`);
            }
            
            allPhotos = await response.json();
            statsBadge.innerText = `📷 ${allPhotos.length} 张照片`;
            
            if (allPhotos.length === 0) {
                photoWallEl.innerHTML = `<div class="empty-message">✨ 暂无照片，请点击「上传照片」添加 ✨</div>`;
                return;
            }
            
            // 按日期分组
            const groups = new Map();
            for (const photo of allPhotos) {
                const date = getSafeDate(photo.shootDate);
                if (!groups.has(date)) groups.set(date, []);
                groups.get(date).push(photo);
            }
            
            // 排序分组（最新在上）
            const sortedGroups = Array.from(groups.keys()).sort((a, b) => b.localeCompare(a));
            
            // 渲染
            let html = '';
            for (const date of sortedGroups) {
                const photos = groups.get(date);
                html += `<div class="date-group">
                            <div class="date-header">📅 ${date} <span>${photos.length}张</span></div>
                            <div class="photo-row">`;
                for (const photo of photos) {
                    html += `
                        <div class="photo-card" data-id="${photo.id}">
                            <img class="photo-img" src="${API_BASE}/photo/${photo.id}/thumbnail" loading="lazy"
                                 onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'%3E%3Crect width=\'100%25\' height=\'100%25\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' fill=\'white\'%3E📷%3C/text%3E%3C/svg%3E'">
                            <div class="photo-info">
                                <div class="photo-name" title="${escapeHtml(photo.fileName)}">${escapeHtml(photo.fileName.substring(0, 28))}</div>
                                <div class="photo-date">📷 ${getSafeDate(photo.shootDate)}</div>
                            </div>
                        </div>
                    `;
                }
                html += `</div></div>`;
            }
            photoWallEl.innerHTML = html;
            
        } catch (err) {
            console.error('加载失败:', err);
            photoWallEl.innerHTML = `<div class="empty-message">❌ 加载失败: ${err.message}<br>请检查后端服务</div>`;
        }
    }
    
    function escapeHtml(str) {
        if (!str) return '';
        return str.replace(/[&<>]/g, function(m) {
            return m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;';
        });
    }
    
    async function uploadFiles(files) {
        if (!files.length) return;
        
        for (const file of files) {
            const formData = new FormData();
            formData.append('photo', file);
            
            try {
                const response = await fetch(`${API_BASE}/upload`, {
                    method: 'POST',
                    body: formData
                });
                if (response.ok) {
                    showToast(`✅ 上传成功: ${file.name}`, 1500);
                } else {
                    const result = await response.json();
                    showToast(`❌ 上传失败: ${result.error || file.name}`, 1500);
                }
            } catch (err) {
                showToast(`❌ 网络错误: ${file.name}`, 1500);
            }
        }
        await loadPhotos();
    }
    
    async function refreshPhotos() {
        refreshBtn.disabled = true;
        refreshBtn.innerText = '⏳ 刷新中...';
        try {
            const response = await fetch(`${API_BASE}/sync`, { method: 'POST' });
            if (response.ok) {
                showToast('✅ 刷新完成', 1500);
                await loadPhotos();
            } else {
                throw new Error('同步失败');
            }
        } catch (err) {
            showToast('❌ 刷新失败', 1500);
        } finally {
            refreshBtn.disabled = false;
            refreshBtn.innerText = '🔄 手动刷新';
        }
    }
    
    async function moveAll() {
        moveAllBtn.disabled = true;
        moveAllBtn.innerText = '⏳ 移动中...';
        try {
            const response = await fetch(`${API_BASE}/move-all`, { method: 'POST' });
            const result = await response.json();
            showToast(`✅ 移动了 ${result.movedCount} 张照片`, 3000);
            await loadPhotos();
        } catch (err) {
            showToast('❌ 移动失败', 1500);
        } finally {
            moveAllBtn.disabled = false;
            moveAllBtn.innerText = '📁 一键移动照片';
        }
    }
    
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length) uploadFiles(Array.from(e.target.files));
    });
    
    uploadBtn.addEventListener('click', () => fileInput.click());
    refreshBtn.addEventListener('click', refreshPhotos);
    moveAllBtn.addEventListener('click', moveAll);
    
    loadPhotos();
})();