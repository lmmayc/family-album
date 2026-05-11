// 文件: modules/routes/uploadRoutes.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs-extra');
const crypto = require('crypto');

const CONFIG = require('../config.js');
const db = require('../database.js');
const fileUtils = require('../fileUtils.js');
const { logManager } = require('../logManager.js');

const upload = multer({ dest: CONFIG.TEMP_UPLOAD_DIR });

// 上传单张照片
router.post('/api/upload', upload.single('photo'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: '未提供文件' });
    }
    
    const { member } = req.body;
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        await fs.remove(req.file.path).catch(()=>{});
        return res.status(400).json({ error: '无效的成员' });
    }
    
    try {
        const fileHash = await fileUtils.computeFileHash(req.file.path);
        const existingPhoto = db.getPhotos().find(p => p.fileHash === fileHash);
        
        if (existingPhoto) {
            await fs.remove(req.file.path);
            return res.json({ success: false, duplicate: true, message: '文件已存在' });
        }
        
        const photoData = await fileUtils.saveUploadedPhoto(req.file.path, req.file.originalname, member);
        await fs.remove(req.file.path).catch(()=>{});
        
        if (photoData) {
            const id = crypto.createHash('md5').update(photoData.filePath + Date.now()).digest('hex');
            const newPhoto = { id, ...photoData };
            await db.addPhoto(newPhoto);
            db.setUploader(id, member);
            
            // 记录上传日志
            await logManager.logUpload(member, req.file.originalname, req.file.size);
            
            res.json({ success: true, photo: newPhoto });
        } else {
            res.status(500).json({ error: '保存失败' });
        }
    } catch (err) {
        console.error('上传失败:', err);
        await fs.remove(req.file.path).catch(()=>{});
        res.status(500).json({ error: err.message });
    }
});

// 批量上传
router.post('/api/upload-batch', upload.array('photos', 1000), async (req, res) => {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: '未提供文件' });
    }
    
    const { member } = req.body;
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        for (const file of req.files) {
            await fs.remove(file.path).catch(()=>{});
        }
        return res.status(400).json({ error: '无效的成员' });
    }
    
    const results = [];
    const uploadedFiles = [];
    
    for (const file of req.files) {
        try {
            const fileHash = await fileUtils.computeFileHash(file.path);
            const existingPhoto = db.getPhotos().find(p => p.fileHash === fileHash);
            
            if (existingPhoto) {
                results.push({ fileName: file.originalname, success: false, duplicate: true });
                await fs.remove(file.path);
                continue;
            }
            
            const photoData = await fileUtils.saveUploadedPhoto(file.path, file.originalname, member);
            await fs.remove(file.path);
            
            if (photoData) {
                const id = crypto.createHash('md5').update(photoData.filePath + Date.now()).digest('hex');
                const newPhoto = { id, ...photoData };
                await db.addPhoto(newPhoto);
                db.setUploader(id, member);
                results.push({ fileName: file.originalname, success: true });
                uploadedFiles.push({ fileName: file.originalname, size: file.size });
            } else {
                results.push({ fileName: file.originalname, success: false });
            }
        } catch (err) {
            results.push({ fileName: file.originalname, success: false, error: err.message });
            await fs.remove(file.path).catch(()=>{});
        }
    }
    
    // 记录批量上传日志
    if (uploadedFiles.length > 0) {
        await logManager.logBatchUpload(member, uploadedFiles);
    }
    
    res.json({ success: true, results, total: results.length, successCount: uploadedFiles.length });
});

module.exports = router;