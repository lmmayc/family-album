// 文件: modules/database.js - 添加数据库索引优化
const fs = require('fs-extra');
const CONFIG = require('./config.js');

let photoMetadata = [];
let interactions = {};
let metadataLock = false;
let interactionsLock = false;

// 索引缓存
let dateIndex = new Map();      // 日期索引
let cameraIndex = new Map();    // 相机索引
let yearMonthIndex = new Map(); // 年月索引

// 重建索引
function rebuildIndexes() {
    console.log('重建索引...');
    dateIndex.clear();
    cameraIndex.clear();
    yearMonthIndex.clear();
    
    for (const photo of photoMetadata) {
        // 日期索引
        const date = photo.shootDate;
        if (date) {
            if (!dateIndex.has(date)) dateIndex.set(date, []);
            dateIndex.get(date).push(photo.id);
            
            // 年月索引
            const yearMonth = date.substring(0, 7);
            if (!yearMonthIndex.has(yearMonth)) yearMonthIndex.set(yearMonth, []);
            yearMonthIndex.get(yearMonth).push(photo.id);
        }
        
        // 相机索引
        if (photo.cameraModel) {
            if (!cameraIndex.has(photo.cameraModel)) cameraIndex.set(photo.cameraModel, []);
            cameraIndex.get(photo.cameraModel).push(photo.id);
        }
    }
    console.log(`索引重建完成: ${dateIndex.size} 个日期, ${cameraIndex.size} 个相机`);
}

// 保存元数据
async function saveMetadata() {
    while (metadataLock) await new Promise(r => setTimeout(r, 50));
    metadataLock = true;
    try {
        await fs.writeJson(CONFIG.METADATA_FILE, photoMetadata, { spaces: 2 });
        rebuildIndexes(); // 保存后重建索引
    } catch (err) {
        console.error('保存元数据失败', err);
    } finally {
        metadataLock = false;
    }
}

// 加载元数据
async function loadMetadata() {
    if (await fs.pathExists(CONFIG.METADATA_FILE)) {
        try {
            photoMetadata = await fs.readJson(CONFIG.METADATA_FILE);
            rebuildIndexes(); // 加载后重建索引
            console.log(`已加载元数据共 ${photoMetadata.length} 条照片`);
        } catch(e) { 
            console.error('读取元数据失败', e); 
            photoMetadata = []; 
        }
    }
    return photoMetadata;
}

// 文件: modules/database.js - 修复分页查询函数

// 分页查询照片（支持日期筛选）
function getPhotosPaginated(page = 1, limit = 50, filter = null, member = null, dateFilter = null) {
    // 确保 page 和 limit 是有效数字
    page = Math.max(1, parseInt(page) || 1);
    limit = Math.max(1, parseInt(limit) || 50);
    
    let filteredPhotos = [...photoMetadata];
    
    // 应用筛选
    if (filter && filter !== 'all' && member) {
        switch(filter) {
            case 'liked':
                filteredPhotos = filteredPhotos.filter(p => interactions[p.id]?.likes?.[member]);
                break;
            case 'favorited':
                filteredPhotos = filteredPhotos.filter(p => interactions[p.id]?.favorites?.[member]);
                break;
            case 'commented':
                filteredPhotos = filteredPhotos.filter(p => interactions[p.id]?.comments?.some(c => c.member === member));
                break;
        }
    }
    
    // 应用日期筛选
    if (dateFilter && dateFilter.year) {
        const year = dateFilter.year;
        const month = dateFilter.month;
        const day = dateFilter.day;
        
        filteredPhotos = filteredPhotos.filter(p => {
            const date = p.shootDate;
            if (!date || date === 'unknown') return false;
            
            const parts = date.split('-');
            if (parts.length !== 3) return false;
            
            const [photoYear, photoMonth, photoDay] = parts;
            
            if (year && photoYear !== year) return false;
            if (month && photoMonth !== month) return false;
            if (day && photoDay !== day) return false;
            
            return true;
        });
    }
    
    // 排序（按日期降序）
    filteredPhotos.sort((a, b) => {
        const dateA = a.shootDate || '';
        const dateB = b.shootDate || '';
        return dateB.localeCompare(dateA);
    });
    
    // 分页
    const start = (page - 1) * limit;
    const end = start + limit;
    const paginated = filteredPhotos.slice(start, end);
    
    return {
        photos: paginated,
        total: filteredPhotos.length,
        page: page,
        limit: limit,
        totalPages: Math.ceil(filteredPhotos.length / limit),
        hasMore: page < Math.ceil(filteredPhotos.length / limit)
    };
}

// 获取照片（保持兼容）
function getPhotos() {
    return photoMetadata;
}

// 设置照片
async function setPhotos(photos) {
    photoMetadata = photos;
    rebuildIndexes();
    await saveMetadata();
}

// 添加照片
async function addPhoto(photo) {
    photoMetadata.push(photo);
    await saveMetadata();
    return photo;
}

// 删除照片
async function removePhoto(photoId) {
    const index = photoMetadata.findIndex(p => p.id === photoId);
    if (index !== -1) {
        const removed = photoMetadata[index];
        photoMetadata.splice(index, 1);
        await saveMetadata();
        return removed;
    }
    return null;
}

// 获取照片互动信息
function getPhotoInteractions(photoId) {
    if (!interactions[photoId]) {
        interactions[photoId] = {
            likes: {},
            favorites: {},
            comments: [],
            uploader: null
        };
    }
    return interactions[photoId];
}

function setUploader(photoId, member) {
    const photoInteractions = getPhotoInteractions(photoId);
    photoInteractions.uploader = member;
    saveInteractions();
}

function addLike(photoId, member) {
    const photoInteractions = getPhotoInteractions(photoId);
    if (photoInteractions.likes[member]) {
        delete photoInteractions.likes[member];
        saveInteractions();
        return false;
    } else {
        photoInteractions.likes[member] = true;
        saveInteractions();
        return true;
    }
}

function addFavorite(photoId, member) {
    const photoInteractions = getPhotoInteractions(photoId);
    if (photoInteractions.favorites[member]) {
        delete photoInteractions.favorites[member];
        saveInteractions();
        return false;
    } else {
        photoInteractions.favorites[member] = true;
        saveInteractions();
        return true;
    }
}

function addComment(photoId, member, comment) {
    const photoInteractions = getPhotoInteractions(photoId);
    photoInteractions.comments.push({
        member: member,
        text: comment,
        time: new Date().toISOString()
    });
    saveInteractions();
    return photoInteractions.comments;
}

function getLikedPhotos(member) {
    const likedIds = [];
    for (const [photoId, data] of Object.entries(interactions)) {
        if (data.likes && data.likes[member]) {
            likedIds.push(photoId);
        }
    }
    return photoMetadata.filter(p => likedIds.includes(p.id));
}

function getFavoritedPhotos(member) {
    const favoritedIds = [];
    for (const [photoId, data] of Object.entries(interactions)) {
        if (data.favorites && data.favorites[member]) {
            favoritedIds.push(photoId);
        }
    }
    return photoMetadata.filter(p => favoritedIds.includes(p.id));
}

function getCommentedPhotos(member) {
    const commentedIds = [];
    for (const [photoId, data] of Object.entries(interactions)) {
        if (data.comments && data.comments.some(c => c.member === member)) {
            commentedIds.push(photoId);
        }
    }
    return photoMetadata.filter(p => commentedIds.includes(p.id));
}

function canDelete(photoId, member) {
    const photoInteractions = getPhotoInteractions(photoId);
    return photoInteractions.uploader === member;
}

// 保存互动数据
async function saveInteractions() {
    while (interactionsLock) await new Promise(r => setTimeout(r, 50));
    interactionsLock = true;
    try {
        await fs.writeJson(CONFIG.INTERACTIONS_FILE, interactions, { spaces: 2 });
    } catch (err) {
        console.error('保存互动数据失败', err);
    } finally {
        interactionsLock = false;
    }
}

async function loadInteractions() {
    if (await fs.pathExists(CONFIG.INTERACTIONS_FILE)) {
        try {
            interactions = await fs.readJson(CONFIG.INTERACTIONS_FILE);
        } catch(e) { 
            interactions = {}; 
        }
    }
    return interactions;
}

module.exports = {
    loadMetadata,
    saveMetadata,
    loadInteractions,
    saveInteractions,
    getPhotos,
    getPhotosPaginated,
    setPhotos,
    addPhoto,
    removePhoto,
    getPhotoInteractions,
    setUploader,
    addLike,
    addFavorite,
    addComment,
    getLikedPhotos,
    getFavoritedPhotos,
    getCommentedPhotos,
    canDelete,
    rebuildIndexes
};