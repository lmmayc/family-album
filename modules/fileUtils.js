const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');
const CONFIG = require('./config.js');
const { extractFullExif, getFileDate } = require('./exif.js');

// 计算文件哈希
async function computeFileHash(filePath) {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('md5');
        const stream = fs.createReadStream(filePath);
        stream.on('data', data => hash.update(data));
        stream.on('end', () => resolve(hash.digest('hex')));
        stream.on('error', reject);
    });
}

// 判断是否为视频
function isVideoFile(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    return CONFIG.VIDEO_EXTENSIONS.includes(ext);
}

// 扫描照片和视频
async function scanPhotos() {
    console.log('开始扫描照片和视频...');
    const files = [];
    let fileCount = 0;
    
    async function walkDir(dir, relativeDir = '') {
        try {
            const entries = await fs.readdir(dir, { withFileTypes: true });
            for (const entry of entries) {
                const fullPath = path.join(dir, entry.name);
                const relPath = relativeDir ? path.join(relativeDir, entry.name) : entry.name;
                
                if (entry.isDirectory()) {
                    if (entry.name === 'temp') continue;
                    await walkDir(fullPath, relPath);
                } else if (entry.isFile()) {
                    const ext = path.extname(entry.name).toLowerCase();
                    if (CONFIG.VALID_EXTENSIONS.includes(ext)) {
                        fileCount++;
                        if (fileCount % 100 === 0) console.log(`扫描进度: ${fileCount} 个文件`);
                        
                        const stat = await fs.stat(fullPath);
                        const isVideo = isVideoFile(fullPath);
                        let exif = null;
                        let shootDate = null;
                        let shootTime = null;
                        
                        if (!isVideo) {
                            exif = await extractFullExif(fullPath);
                            shootDate = exif?.shootDate || await getFileDate(fullPath);
                            shootTime = exif?.shootTime || null;
                        } else {
                            shootDate = await getFileDate(fullPath);
                        }
                        
                        const fileHash = await computeFileHash(fullPath);
                        
                        files.push({
                            id: crypto.createHash('md5').update(relPath + stat.mtime.getTime()).digest('hex'),
                            fileName: entry.name,
                            filePath: relPath,
                            relativeDir: relativeDir || '',
                            shootDate: shootDate,
                            shootTime: shootTime,
                            fileHash: fileHash,
                            size: stat.size,
                            mtime: stat.mtime.toISOString(),
                            isVideo: isVideo,
                            cameraMake: exif?.cameraMake || null,
                            cameraModel: exif?.cameraModel || null,
                            aperture: exif?.aperture || null,
                            shutterSpeed: exif?.shutterSpeed || null,
                            iso: exif?.iso || null,
                            focalLength: exif?.focalLength || null,
                            width: exif?.width || null,
                            height: exif?.height || null,
                            gpsLat: exif?.gpsLat || null,
                            gpsLon: exif?.gpsLon || null
                        });
                    }
                }
            }
        } catch (err) {
            console.error(`扫描目录失败:`, err.message);
        }
    }
    
    await walkDir(CONFIG.PHOTO_ROOT);
    console.log(`扫描完成，找到 ${files.length} 个文件（照片+视频）`);
    return files;
}

// 移动文件到日期文件夹
async function movePhotoToDateFolder(photo) {
    const oldPath = path.join(CONFIG.PHOTO_ROOT, photo.filePath);
    if (!await fs.pathExists(oldPath)) return null;
    
    const targetDir = path.join(CONFIG.PHOTO_ROOT, photo.shootDate);
    await fs.ensureDir(targetDir);
    
    const newPath = path.join(targetDir, photo.fileName);
    if (oldPath !== newPath && !await fs.pathExists(newPath)) {
        await fs.move(oldPath, newPath);
        const newRelativePath = path.relative(CONFIG.PHOTO_ROOT, newPath);
        return newRelativePath;
    }
    return null;
}

// 软删除文件（移到temp文件夹）
async function softDeleteFile(filePath, originalPath, member) {
    const tempDir = CONFIG.TEMP_DELETE_DIR;
    await fs.ensureDir(tempDir);
    
    const fileName = path.basename(originalPath);
    const ext = path.extname(fileName);
    const baseName = path.basename(fileName, ext);
    const timestamp = Date.now();
    const newFileName = `${baseName}_${timestamp}${ext}`;
    const targetPath = path.join(tempDir, newFileName);
    
    const deleteRecord = {
        originalPath: originalPath,
        deletedAt: new Date().toISOString(),
        deletedBy: member
    };
    
    const recordPath = path.join(tempDir, `${newFileName}.json`);
    await fs.writeJson(recordPath, deleteRecord);
    await fs.move(filePath, targetPath);
    return targetPath;
}

// 删除照片文件
async function deletePhotoFile(filePath, originalPath, member) {
    const fullPath = path.join(CONFIG.PHOTO_ROOT, filePath);
    if (await fs.pathExists(fullPath)) {
        await softDeleteFile(fullPath, originalPath, member);
        return true;
    }
    return false;
}

// 保存上传的文件 - 修复导出问题
async function saveUploadedPhoto(tempPath, originalName, member) {
    const ext = path.extname(originalName).toLowerCase();
    if (!CONFIG.VALID_EXTENSIONS.includes(ext)) return null;
    
    const isVideo = CONFIG.VIDEO_EXTENSIONS.includes(ext);
    
    try {
        let shootDate;
        let exif = null;
        
        if (!isVideo) {
            exif = await extractFullExif(tempPath);
            shootDate = exif?.shootDate || await getFileDate(tempPath);
        } else {
            shootDate = await getFileDate(tempPath);
        }
        
        const targetDir = path.join(CONFIG.PHOTO_ROOT, shootDate);
        await fs.ensureDir(targetDir);
        
        const baseName = path.basename(originalName, ext);
        let finalFileName = originalName;
        let targetPath = path.join(targetDir, finalFileName);
        let counter = 1;
        
        while (await fs.pathExists(targetPath)) {
            finalFileName = `${baseName}_${counter}${ext}`;
            targetPath = path.join(targetDir, finalFileName);
            counter++;
        }
        
        await fs.move(tempPath, targetPath);
        
        const relativePath = path.join(shootDate, finalFileName);
        const stat = await fs.stat(targetPath);
        const fileHash = await computeFileHash(targetPath);
        
        return {
            fileName: finalFileName,
            filePath: relativePath,
            relativeDir: shootDate,
            shootDate: shootDate,
            shootTime: exif?.shootTime || null,
            fileHash: fileHash,
            size: stat.size,
            mtime: stat.mtime.toISOString(),
            isVideo: isVideo,
            cameraMake: exif?.cameraMake || null,
            cameraModel: exif?.cameraModel || null,
            aperture: exif?.aperture || null,
            shutterSpeed: exif?.shutterSpeed || null,
            iso: exif?.iso || null,
            focalLength: exif?.focalLength || null,
            width: exif?.width || null,
            height: exif?.height || null,
            gpsLat: exif?.gpsLat || null,
            gpsLon: exif?.gpsLon || null
        };
    } catch (err) {
        console.error(`保存文件失败:`, err);
        return null;
    }
}

module.exports = {
    computeFileHash,
    scanPhotos,
    movePhotoToDateFolder,
    deletePhotoFile,
    saveUploadedPhoto,
    isVideoFile,
    softDeleteFile
};