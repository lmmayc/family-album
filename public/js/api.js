// API 调用模块
const API = {
    // 获取所有照片
    async getPhotos() {
        const response = await fetch(`${CONFIG.API_BASE}/photos`);
        if (!response.ok) throw new Error('获取照片失败');
        return response.json();
    },
    
    // 上传单张照片
    async uploadPhoto(file) {
        const formData = new FormData();
        formData.append('photo', file);
        const response = await fetch(`${CONFIG.API_BASE}/upload`, {
            method: 'POST',
            body: formData
        });
        return response.json();
    },
    
    // 同步/刷新
    async sync() {
        const response = await fetch(`${CONFIG.API_BASE}/sync`, { method: 'POST' });
        return response.json();
    },
    
    // 一键移动
    async moveAll() {
        const response = await fetch(`${CONFIG.API_BASE}/move-all`, { method: 'POST' });
        return response.json();
    },
    
    // 获取照片互动信息
    async getInteractions(photoId) {
        const response = await fetch(`${CONFIG.API_BASE}/photo/${photoId}/interactions`);
        return response.json();
    },
    
    // 点赞
    async like(photoId, member) {
        const response = await fetch(`${CONFIG.API_BASE}/photo/${photoId}/like`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ member })
        });
        return response.json();
    },
    
    // 收藏
    async favorite(photoId, member) {
        const response = await fetch(`${CONFIG.API_BASE}/photo/${photoId}/favorite`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ member })
        });
        return response.json();
    },
    
    // 评论
    async comment(photoId, member, comment) {
        const response = await fetch(`${CONFIG.API_BASE}/photo/${photoId}/comment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ member, comment })
        });
        return response.json();
    },
    
    // 删除照片
    async deletePhoto(photoId, member) {
        const response = await fetch(`${CONFIG.API_BASE}/photo/${photoId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ member })
        });
        return response.json();
    },
    
    // 获取缩略图URL
    getThumbnailUrl(photoId) {
        return `${CONFIG.API_BASE}/photo/${photoId}/thumbnail`;
    },
    
    // 获取原图URL
    getFileUrl(photoId) {
        return `${CONFIG.API_BASE}/photo/${photoId}/file`;
    }
};