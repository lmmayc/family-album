// 文件: modules/routes/photoRoutes.js - 暂时移除日志引用
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const path = require('path');
const fs = require('fs-extra');

const CONFIG = require('../config.js');
const db = require('../database.js');
const fileUtils = require('../fileUtils.js');
// 暂时注释日志功能
const { logManager } = require('../logManager.js');

// 文件: modules/routes/photoRoutes.js - 添加旋转功能

const sharp = require('sharp');

// 旋转照片
router.post('/api/photo/:id/rotate', async (req, res) => {
    const { angle, member } = req.body;
    
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        return res.status(400).json({ error: '无效的成员' });
    }
    
    const photo = db.getPhotos().find(p => p.id === req.params.id);
    if (!photo) {
        return res.status(404).json({ error: '照片不存在' });
    }
    
    // 只处理图片，不处理视频
    if (photo.isVideo) {
        return res.status(400).json({ error: '视频不支持旋转' });
    }
    
    const fullPath = path.join(CONFIG.PHOTO_ROOT, photo.filePath);
    if (!await fs.pathExists(fullPath)) {
        return res.status(404).json({ error: '文件不存在' });
    }
    
    try {
        // 使用 sharp 旋转图片
        const rotatedImageBuffer = await sharp(fullPath)
            .rotate(angle)
            .toBuffer();
        
        // 保存旋转后的图片
        await fs.writeFile(fullPath, rotatedImageBuffer);
        
        // 记录旋转日志
        await logManager.addLog('rotate', member, `旋转照片: ${photo.fileName}`, { fileName: photo.fileName, angle: angle });
        
        res.json({ success: true, message: `照片已旋转 ${angle} 度` });
    } catch (err) {
        console.error('旋转照片失败:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

// 修改 getPhotosPaginated 调用，传入日期筛选参数

// 文件: modules/routes/photoRoutes.js - 修复日期筛选

// 获取照片（分页版）
router.get('/api/photos', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const filter = req.query.filter || 'all';
        const member = req.query.member;
        const year = req.query.year;
        const month = req.query.month;
        const day = req.query.day;
        
        // 构建日期筛选对象
        let dateFilter = null;
        if (year && year !== 'undefined' && year !== 'null') {
            dateFilter = { 
                year: year, 
                month: (month && month !== 'undefined' && month !== 'null') ? month : null, 
                day: (day && day !== 'undefined' && day !== 'null') ? day : null 
            };
        }
        
        // console.log('分页查询参数:', { page, limit, filter, member, dateFilter });
        
        const result = db.getPhotosPaginated(page, limit, filter, member, dateFilter);
        
        // 不返回文件名
        const safePhotos = result.photos.map(p => {
            const { fileName, ...rest } = p;
            return rest;
        });
        
        res.json({
            photos: safePhotos,
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
            hasMore: result.hasMore
        });
    } catch(err) {
        console.error('获取文件失败:', err);
        res.status(500).json({ error: err.message, stack: err.stack });
    }
});

// 获取照片统计（用于日期选择器）
router.get('/api/photos/stats', async (req, res) => {
    try {
        const photos = db.getPhotos();
        const years = new Set();
        const monthsMap = new Map();  // year -> Set of months
        const daysMap = new Map();    // "year-month" -> Set of days
        
        for (const photo of photos) {
            const date = photo.shootDate;
            if (date && date !== 'unknown' && date !== '未知日期') {
                const parts = date.split('-');
                if (parts.length === 3) {
                    const [year, month, day] = parts;
                    years.add(year);
                    
                    if (!monthsMap.has(year)) monthsMap.set(year, new Set());
                    monthsMap.get(year).add(month);
                    
                    const key = `${year}-${month}`;
                    if (!daysMap.has(key)) daysMap.set(key, new Set());
                    daysMap.get(key).add(day);
                }
            }
        }
        
        // 转换为数组并排序
        const sortedYears = Array.from(years).sort().reverse();
        
        // 构建月份数据
        const monthsData = {};
        for (const [year, months] of monthsMap) {
            monthsData[year] = Array.from(months).sort();
        }
        
        // 构建日期数据
        const daysData = {};
        for (const [key, days] of daysMap) {
            daysData[key] = Array.from(days).sort();
        }
        
        res.json({
            total: photos.length,
            years: sortedYears,
            months: monthsData,
            days: daysData
        });
    } catch(err) {
        console.error('获取统计失败:', err);
        res.status(500).json({ error: err.message });
    }
});

// 获取文件按过滤类型
router.get('/api/photos/filter/:type', async (req, res) => {
    try {
        const { type } = req.params;
        const { member } = req.query;
        
        if (!member) {
            return res.status(400).json({ error: '缺少成员参数' });
        }
        
        let files = [];
        switch(type) {
            case 'liked':
                files = db.getLikedPhotos(member);
                break;
            case 'favorited':
                files = db.getFavoritedPhotos(member);
                break;
            case 'commented':
                files = db.getCommentedPhotos(member);
                break;
            default:
                files = db.getPhotos();
        }
        
        // 不返回文件名
        const safeFiles = files.map(f => {
            const { fileName, ...rest } = f;
            return rest;
        });
        
        const sorted = [...safeFiles].sort((a, b) => {
            return (b.shootDate || 'unknown').localeCompare(a.shootDate || 'unknown');
        });
        res.json(sorted);
    } catch(err) {
        console.error('获取过滤文件失败:', err);
        res.status(500).json({ error: err.message });
    }
});

// 同步/刷新
router.post('/api/sync', async (req, res) => {
    try {
        const files = await fileUtils.scanPhotos();
        await db.setPhotos(files);
        res.json({ success: true, total: files.length });
    } catch (err) {
        console.error('同步失败:', err);
        res.status(500).json({ error: err.message });
    }
});

// 一键移动
router.post('/api/move-all', async (req, res) => {
    let movedCount = 0;
    try {
        const files = db.getPhotos();
        for (const file of files) {
            const newPath = await fileUtils.movePhotoToDateFolder(file);
            if (newPath) {
                file.filePath = newPath;
                file.relativeDir = file.shootDate;
                movedCount++;
            }
        }
        await db.saveMetadata();
        res.json({ success: true, movedCount });
    } catch (err) {
        console.error('移动失败:', err);
        res.status(500).json({ error: err.message });
    }
});

// 获取缩略图/视频预览
router.get('/api/photo/:id/thumbnail', async (req, res) => {
    const photo = db.getPhotos().find(p => p.id === req.params.id);
    if (!photo) return res.status(404).send('Not found');
    const fullPath = path.join(CONFIG.PHOTO_ROOT, photo.filePath);
    if (!await fs.pathExists(fullPath)) return res.status(404).send('File missing');
    res.sendFile(fullPath);
});

// 获取原文件
router.get('/api/photo/:id/file', async (req, res) => {
    const photo = db.getPhotos().find(p => p.id === req.params.id);
    if (!photo) return res.status(404).send('Not found');
    const fullPath = path.join(CONFIG.PHOTO_ROOT, photo.filePath);
    if (!await fs.pathExists(fullPath)) return res.status(404).send('File missing');
    res.sendFile(fullPath);
});

// 获取更新日志
router.get('/api/changelog', async (req, res) => {
    try {
        const changelogPath = path.join(CONFIG.DATA_DIR, 'changelog.json');
        if (await fs.pathExists(changelogPath)) {
            const changelog = await fs.readJson(changelogPath);
            res.json(changelog);
        } else {
            const defaultChangelog = {
                version: "2.0.0",
                updates: [
                    { date: "2026-05-07", title: "🎉 家庭相册正式版发布", content: "支持照片/视频上传、自动EXIF提取、按日期分类" },
                    { date: "2026-05-07", title: "📱 设备信息显示", content: "照片展示时显示拍摄设备型号和品牌" },
                    { date: "2026-05-07", title: "📍 GPS位置显示", content: "支持显示照片拍摄地点（如有GPS信息）" },
                    { date: "2026-05-07", title: "📊 操作日志系统", content: "记录访问、上传、删除等操作，每月归档" },
                    { date: "2026-05-07", title: "📦 批量上传", content: "支持一次选择多张照片/视频批量上传" }
                ]
            };
            res.json(defaultChangelog);
        }
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// 获取操作日志
router.get('/api/logs/:month', async (req, res) => {
    try {
        const month = req.params.month;
        const logs = await logManager.getLogs(month);
        res.json(logs);
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// 获取可用日志月份
router.get('/api/logs-months', async (req, res) => {
    try {
        const months = await logManager.getAvailableMonths();
        res.json(months);
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// 删除文件（需要管理员密码）- 添加删除日志
router.delete('/api/photo/:id', async (req, res) => {
    const { member, password } = req.body;
    
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        return res.status(400).json({ error: '无效的成员' });
    }
    
    if (password !== CONFIG.ADMIN_PASSWORD) {
        return res.status(403).json({ error: '密码错误，无法删除' });
    }
    
    const photo = db.getPhotos().find(p => p.id === req.params.id);
    if (!photo) {
        return res.status(404).json({ error: '文件不存在' });
    }
    
    const success = await fileUtils.deletePhotoFile(photo.filePath, photo.fileName, member);
    if (success) {
        await db.removePhoto(req.params.id);
        // 记录删除日志
        await logManager.logDelete(member, photo.fileName, photo.filePath);
        res.json({ success: true, message: '文件已移至回收站' });
    } else {
        res.status(500).json({ error: '删除文件失败' });
    }
});

// 获取操作日志
router.get('/api/logs/:month', async (req, res) => {
    try {
        const month = req.params.month;
        // 暂时返回空数组，日志功能后续完善
        res.json([]);
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// 获取可用日志月份
router.get('/api/logs-months', async (req, res) => {
    try {
        // 暂时返回空数组，日志功能后续完善
        res.json([]);
    } catch(err) {
        res.status(500).json({ error: err.message });
    }
});

// 删除文件（需要管理员密码）
router.delete('/api/photo/:id', async (req, res) => {
    const { member, password } = req.body;
    
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        return res.status(400).json({ error: '无效的成员' });
    }
    
    // 验证管理员密码
    if (password !== CONFIG.ADMIN_PASSWORD) {
        return res.status(403).json({ error: '密码错误，无法删除' });
    }
    
    const photo = db.getPhotos().find(p => p.id === req.params.id);
    if (!photo) {
        return res.status(404).json({ error: '文件不存在' });
    }
    
    // 软删除：移动到 temp 文件夹
    const success = await fileUtils.deletePhotoFile(photo.filePath, photo.fileName, member);
    if (success) {
        await db.removePhoto(req.params.id);
        res.json({ success: true, message: '文件已移至回收站' });
    } else {
        res.status(500).json({ error: '删除文件失败' });
    }
});

module.exports = router;