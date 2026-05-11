// 文件: modules/logManager.js
const fs = require('fs-extra');
const path = require('path');
const CONFIG = require('./config.js');

const LOG_DIR = path.join(CONFIG.DATA_DIR, 'logs');

// 确保日志目录存在
if (!fs.existsSync(LOG_DIR)) {
    fs.ensureDirSync(LOG_DIR);
}

class LogManager {
    // 获取当前月份的文件名
    getCurrentMonthFile() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        return `${year}-${month}.json`;
    }

    // 添加日志
    async addLog(type, member, action, details = {}) {
        try {
            const fileName = this.getCurrentMonthFile();
            const filePath = path.join(LOG_DIR, fileName);
            
            let logs = [];
            if (await fs.pathExists(filePath)) {
                logs = await fs.readJson(filePath);
            }
            
            logs.push({
                id: Date.now(),
                time: new Date().toISOString(),
                type: type, // 'access', 'upload', 'delete', 'login'
                member: member,
                action: action,
                details: details
            });
            
            await fs.writeJson(filePath, logs, { spaces: 2 });
            // console.log(`📝 日志记录: ${type} - ${member} - ${action}`);
        } catch (err) {
            console.error('写入日志失败:', err);
        }
    }

    // 获取指定月份的日志
    async getLogs(month) {
        try {
            const filePath = path.join(LOG_DIR, `${month}.json`);
            if (await fs.pathExists(filePath)) {
                return await fs.readJson(filePath);
            }
            return [];
        } catch (err) {
            console.error('读取日志失败:', err);
            return [];
        }
    }

    // 获取所有可用的月份
    async getAvailableMonths() {
        try {
            const files = await fs.readdir(LOG_DIR);
            return files
                .filter(f => f.endsWith('.json'))
                .map(f => f.replace('.json', ''))
                .sort()
                .reverse();
        } catch (err) {
            return [];
        }
    }

    // 记录访问
    async logAccess(member, page) {
        await this.addLog('access', member, `访问页面: ${page}`, { page });
    }

    // 记录上传
    async logUpload(member, fileName, fileSize) {
        await this.addLog('upload', member, `上传文件: ${fileName}`, { fileName, fileSize });
    }

    // 记录批量上传
    async logBatchUpload(member, files) {
        await this.addLog('upload', member, `批量上传 ${files.length} 个文件`, { fileCount: files.length, files: files.map(f => f.fileName) });
    }

    // 记录删除
    async logDelete(member, fileName, filePath) {
        await this.addLog('delete', member, `删除文件: ${fileName}`, { fileName, filePath });
    }

    // 记录登录
    async logLogin(member) {
        await this.addLog('login', member, `登录系统`, {});
    }
}

const logManager = new LogManager();
module.exports = { logManager };