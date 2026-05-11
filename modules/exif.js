const exifr = require('exifr');
const fs = require('fs-extra');

// 从字符串提取日期
function parseDateFromString(dateStr) {
    if (!dateStr) return null;
    let match = dateStr.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
    match = dateStr.match(/(\d{4}):(\d{2}):(\d{2})/);
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
    return null;
}

// 格式化光圈
function formatAperture(value) {
    if (!value) return null;
    if (typeof value === 'number') return `f/${value.toFixed(1)}`;
    return String(value);
}

// 格式化快门速度
function formatShutterSpeed(value) {
    if (!value) return null;
    if (typeof value === 'number') {
        if (value < 1) return `1/${Math.round(1 / value)}`;
        return `${value}"`;
    }
    return String(value);
}

// 提取EXIF信息
async function extractFullExif(filePath) {
    try {
        const exifData = await exifr.parse(filePath, {
            translateKeys: false,
            translateValues: false,
            sanitize: false,
            reviveValues: false,
            mergeOutput: true
        });
        
        if (!exifData) return null;
        
        // 提取拍摄日期
        let shootDate = null;
        let shootTime = null;
        
        const dateCandidates = [
            exifData.DateTimeOriginal,
            exifData.CreateDate,
            exifData['306'],
            exifData['36867'],
            exifData['36868'],
            exifData.DateTime,
            exifData.GPSDateTime
        ];
        
        for (const dateValue of dateCandidates) {
            if (dateValue) {
                if (typeof dateValue === 'string') {
                    shootDate = parseDateFromString(dateValue);
                    const timeMatch = dateValue.match(/(\d{2}):(\d{2}):(\d{2})/);
                    if (timeMatch && !shootTime) {
                        shootTime = `${timeMatch[1]}:${timeMatch[2]}:${timeMatch[3]}`;
                    }
                } else if (dateValue instanceof Date && !shootDate) {
                    shootDate = `${dateValue.getFullYear()}-${String(dateValue.getMonth() + 1).padStart(2, '0')}-${String(dateValue.getDate()).padStart(2, '0')}`;
                    shootTime = `${String(dateValue.getHours()).padStart(2, '0')}:${String(dateValue.getMinutes()).padStart(2, '0')}:${String(dateValue.getSeconds()).padStart(2, '0')}`;
                }
                if (shootDate) break;
            }
        }
        
        return {
            shootDate: shootDate,
            shootTime: shootTime,
            cameraMake: exifData.Make || exifData['271'] || null,
            cameraModel: exifData.Model || exifData['272'] || null,
            aperture: exifData.FNumber ? formatAperture(exifData.FNumber) : null,
            shutterSpeed: exifData.ExposureTime ? formatShutterSpeed(exifData.ExposureTime) : null,
            iso: exifData.ISO || exifData['34855'] || null,
            focalLength: exifData.FocalLength ? (typeof exifData.FocalLength === 'number' ? `${exifData.FocalLength}mm` : exifData.FocalLength) : null,
            width: exifData.ImageWidth || exifData['256'] || null,
            height: exifData.ImageHeight || exifData['257'] || null,
            gpsLat: exifData.latitude || exifData.GPSLatitude || null,
            gpsLon: exifData.longitude || exifData.GPSLongitude || null
        };
    } catch (err) {
        return null;
    }
}

// 获取文件日期（备用）
async function getFileDate(filePath) {
    try {
        const stat = await fs.stat(filePath);
        const mtime = stat.mtime;
        return `${mtime.getFullYear()}-${String(mtime.getMonth() + 1).padStart(2, '0')}-${String(mtime.getDate()).padStart(2, '0')}`;
    } catch (err) {
        return 'unknown';
    }
}

module.exports = {
    extractFullExif,
    getFileDate,
    parseDateFromString
};