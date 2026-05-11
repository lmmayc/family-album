// 文件: public/js/upload.js - 批量上传
let fileInput = null;
let isUploading = false;

// 文件: public/js/upload.js - 解除上传数量限制

// 批量上传 - 无数量限制
async function uploadFiles(files) {
    if (!files.length || isUploading) return;
    
    isUploading = true;
    let successCount = 0;
    let duplicateCount = 0;
    let failCount = 0;
    
    const total = files.length;
    showUploadProgress(0, total, `准备上传 ${total} 个文件...`);
    
    // 分批上传，每批10个，避免一次性请求过大
    const batchSize = 10;
    const batches = [];
    for (let i = 0; i < files.length; i += batchSize) {
        batches.push(files.slice(i, i + batchSize));
    }
    
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
        const batch = batches[batchIndex];
        const formData = new FormData();
        
        for (const file of batch) {
            formData.append('photos', file);
        }
        formData.append('member', currentMember);
        
        try {
            const response = await fetch('/api/upload-batch', {
                method: 'POST',
                body: formData
            });
            
            const result = await response.json();
            
            if (result.success && result.results) {
                for (const r of result.results) {
                    if (r.success) {
                        successCount++;
                    } else if (r.duplicate) {
                        duplicateCount++;
                    } else {
                        failCount++;
                    }
                }
            }
            
            const completed = Math.min((batchIndex + 1) * batchSize, total);
            showUploadProgress(completed, total, `已完成 ${completed}/${total}`);
            
        } catch (err) {
            console.error('批量上传失败:', err);
            failCount += batch.length;
        }
    }
    
    hideUploadProgress();
    isUploading = false;
    
    let msg = `📸 上传完成: 成功 ${successCount} 张`;
    if (duplicateCount > 0) msg += `, 重复 ${duplicateCount} 张`;
    if (failCount > 0) msg += `, 失败 ${failCount} 张`;
    showToast(msg, 4000);
    
    if (successCount > 0) {
        await refreshGallery();
    }
}

// 触发文件选择 - 移除 multiple 限制已在 HTML 中设置
function triggerUpload() {
    if (!fileInput) {
        fileInput = document.getElementById('fileInput');
    }
    fileInput.value = '';
    fileInput.click();
}

// 初始化上传功能
function initUpload() {
    fileInput = document.getElementById('fileInput');
    if (fileInput) {
        fileInput.removeEventListener('change', uploadChangeHandler);
        fileInput.addEventListener('change', uploadChangeHandler);
    }
    
    const uploadBtn = document.getElementById('uploadBtn');
    if (uploadBtn) {
        uploadBtn.removeEventListener('click', triggerUpload);
        uploadBtn.addEventListener('click', triggerUpload);
    }
}

// 上传变化处理
function uploadChangeHandler(e) {
    if (e.target.files && e.target.files.length) {
        uploadFiles(Array.from(e.target.files));
    }
    if (fileInput) fileInput.value = '';
}

// 导出
window.initUpload = initUpload;