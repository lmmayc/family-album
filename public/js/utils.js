// 工具函数模块 - 使用免费的OpenStreetMap Nominatim API

let toastTimeout = null;

function showToast(msg, duration = 3000) {
    let toast = document.querySelector('.toast-message');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast-message';
        document.body.appendChild(toast);
    }
    toast.innerText = msg;
    toast.style.opacity = '1';
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.style.opacity = '0';
    }, duration);
}

function formatFileSize(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
    return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
}

function getSafeDate(date) {
    if (!date) return '未知日期';
    if (typeof date === 'string') return date;
    return String(date);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>]/g, function(m) {
        return m === '&' ? '&amp;' : m === '<' ? '&lt;' : '&gt;';
    });
}

function showUploadProgress(current, total, fileName = '') {
    let container = document.querySelector('.upload-progress-container');
    if (!container && current < total) {
        container = document.createElement('div');
        container.className = 'upload-progress-container';
        container.innerHTML = `
            <div class="upload-progress-text">上传中...</div>
            <div class="upload-progress-bar"><div class="upload-progress-fill"></div></div>
        `;
        document.body.appendChild(container);
    }
    
    if (container) {
        const percent = Math.round((current / total) * 100);
        const textEl = container.querySelector('.upload-progress-text');
        const fillEl = container.querySelector('.upload-progress-fill');
        if (textEl) {
            textEl.innerText = `📤 ${current}/${total} (${percent}%) ${fileName ? ' - ' + fileName.substring(0, 25) : ''}`;
        }
        if (fillEl) fillEl.style.width = `${percent}%`;
    }
    
    if (current >= total && container) {
        setTimeout(() => {
            if (container) container.remove();
        }, 1500);
    }
}

function hideUploadProgress() {
    const container = document.querySelector('.upload-progress-container');
    if (container) container.remove();
}
