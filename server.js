// 文件: server.js - 修复ESM兼容性问题
const express = require('express');
const path = require('path');
const fs = require('fs-extra');

// 导入配置和数据库
const CONFIG = require('./modules/config.js');
const db = require('./modules/database.js');
const fileUtils = require('./modules/fileUtils.js');

// 导入路由 - 使用 require 而不是 import
const photoRoutes = require('./modules/routes/photoRoutes.js');
const interactionRoutes = require('./modules/routes/interactionRoutes.js');
const uploadRoutes = require('./modules/routes/uploadRoutes.js');

const app = express();

// 中间件
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 注册路由
app.use(photoRoutes);
app.use(interactionRoutes);
app.use(uploadRoutes);

// 启动服务器
async function startServer() {
    try {
        // 加载数据
        await db.loadMetadata();
        await db.loadInteractions();
        
        // 如果元数据为空，执行扫描
        const photos = db.getPhotos();
        if (photos.length === 0) {
            console.log('首次启动，执行全量扫描...');
            const scannedPhotos = await fileUtils.scanPhotos();
            await db.setPhotos(scannedPhotos);
        } else {
            console.log(`已有 ${photos.length} 条照片记录`);
        }
        
        app.listen(CONFIG.PORT, '0.0.0.0', () => {
            console.log(`\n✅ 家庭相册服务运行在:`);
            console.log(`   http://localhost:${CONFIG.PORT}`);
            
            const { networkInterfaces } = require('os');
            const nets = networkInterfaces();
            for (const name of Object.keys(nets)) {
                for (const net of nets[name]) {
                    if (net.family === 'IPv4' && !net.internal) {
                        console.log(`   http://${net.address}:${CONFIG.PORT}`);
                    }
                }
            }
            
            console.log(`\n📁 照片根目录: ${CONFIG.PHOTO_ROOT}`);
            console.log(`📊 照片数量: ${db.getPhotos().length}`);
            console.log(`👨‍👩‍👧‍👦 家庭成员: ${CONFIG.FAMILY_MEMBERS.join(', ')}`);
            console.log(`\n按 Ctrl+C 停止服务\n`);
        });
    } catch (err) {
        console.error('启动失败:', err);
        process.exit(1);
    }
}

startServer().catch(console.error);