const path = require('path');

// 配置
const CONFIG = {
    PORT: process.env.PORT || 3000,
    PHOTO_ROOT: process.env.PHOTO_ROOT || 'F:\\家庭相册',
    TEMP_DELETE_DIR: path.join('F:\\家庭相册', 'temp'),  // 删除文件移动目录
    DATA_DIR: path.join(__dirname, '..', 'data'),
    METADATA_FILE: path.join(__dirname, '..', 'data', 'photo-metadata.json'),
    INTERACTIONS_FILE: path.join(__dirname, '..', 'data', 'interactions.json'),
    TEMP_UPLOAD_DIR: path.join(__dirname, '..', 'temp_uploads'),
    FAMILY_MEMBERS: ['爸爸', '妈妈', '爷爷', '奶奶', '姐姐', '弟弟'],
    ADMIN_PASSWORD: '605088',  // 管理员密码
    VALID_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.heic', '.heif', '.mp4', '.mov', '.avi', '.mkv', '.webm'],
    VIDEO_EXTENSIONS: ['.mp4', '.mov', '.avi', '.mkv', '.webm']
};

// 确保目录存在
const fs = require('fs-extra');
fs.ensureDirSync(CONFIG.PHOTO_ROOT);
fs.ensureDirSync(CONFIG.TEMP_DELETE_DIR);
fs.ensureDirSync(CONFIG.DATA_DIR);
fs.ensureDirSync(CONFIG.TEMP_UPLOAD_DIR);

module.exports = CONFIG;