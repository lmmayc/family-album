// 文件: modules/routes/interactionRoutes.js
const express = require('express');
const router = express.Router();
const CONFIG = require('../config.js');
const db = require('../database.js');

// 获取照片互动信息
router.get('/api/photo/:id/interactions', async (req, res) => {
    const photo = db.getPhotos().find(p => p.id === req.params.id);
    if (!photo) return res.status(404).json({ error: '照片不存在' });
    
    const photoInteractions = db.getPhotoInteractions(req.params.id);
    res.json({
        likeCount: Object.keys(photoInteractions.likes).length,
        favoriteCount: Object.keys(photoInteractions.favorites).length,
        comments: photoInteractions.comments,
        likedBy: photoInteractions.likes,
        favoritedBy: photoInteractions.favorites,
        uploader: photoInteractions.uploader
    });
});

// 点赞/取消点赞
router.post('/api/photo/:id/like', async (req, res) => {
    const { member } = req.body;
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        return res.status(400).json({ error: '无效的成员' });
    }
    
    const isLiked = db.addLike(req.params.id, member);
    const photoInteractions = db.getPhotoInteractions(req.params.id);
    
    res.json({
        success: true,
        isLiked: isLiked,
        likeCount: Object.keys(photoInteractions.likes).length
    });
});

// 收藏/取消收藏
router.post('/api/photo/:id/favorite', async (req, res) => {
    const { member } = req.body;
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        return res.status(400).json({ error: '无效的成员' });
    }
    
    const isFavorited = db.addFavorite(req.params.id, member);
    const photoInteractions = db.getPhotoInteractions(req.params.id);
    
    res.json({
        success: true,
        isFavorited: isFavorited,
        favoriteCount: Object.keys(photoInteractions.favorites).length
    });
});

// 添加评论
router.post('/api/photo/:id/comment', async (req, res) => {
    const { member, comment } = req.body;
    if (!member || !CONFIG.FAMILY_MEMBERS.includes(member)) {
        return res.status(400).json({ error: '无效的成员' });
    }
    if (!comment || comment.trim() === '') {
        return res.status(400).json({ error: '评论不能为空' });
    }
    
    const comments = db.addComment(req.params.id, member, comment.trim());
    res.json({
        success: true,
        comments: comments
    });
});

// 获取家庭成员列表
router.get('/api/family-members', async (req, res) => {
    res.json(CONFIG.FAMILY_MEMBERS);
});

module.exports = router;