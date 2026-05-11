// 照片查看器模块 - 完整版（包含旋转）
let currentViewerIndex = -1;
let viewerPhotos = [];
let viewer = null;
let viewerImage = null;
let videoPlayer = null;
let imageContainer = null;

// 缩放相关变量
let currentZoom = 1;
let minZoom = 0.1;
let maxZoom = 5;
let zoomStep = 0.1;
let isDragging = false;
let dragStart = { x: 0, y: 0 };
let imagePosition = { x: 0, y: 0 };
let originalImageWidth = 0;
let originalImageHeight = 0;

// 旋转相关变量
let currentRotation = 0;

// 获取查看器元素
function getViewerElements() {
    viewer = document.getElementById('photoViewer');
    viewerImage = document.getElementById('viewerImage');
    videoPlayer = document.getElementById('videoPlayer');
    imageContainer = document.getElementById('imageContainer');
    
    if (!imageContainer && viewerImage && viewerImage.parentElement) {
        imageContainer = viewerImage.parentElement;
    }
    
    return { viewer, viewerImage, videoPlayer, imageContainer };
}

// 重置缩放和位置
function resetZoom() {
    currentZoom = 1;
    imagePosition = { x: 0, y: 0 };
    updateImageTransform();
    updateZoomPercent();
}

// 检测是否为手机端
function isMobile() {
    return window.innerWidth <= 768;
}

// 适应屏幕函数 - 修复
function fitToScreen() {
    if (!viewerImage || !imageContainer) {
        console.error('fitToScreen: 元素不存在');
        return;
    }
    
    const containerRect = imageContainer.getBoundingClientRect();
    const imgWidth = originalImageWidth || viewerImage.naturalWidth;
    const imgHeight = originalImageHeight || viewerImage.naturalHeight;
    
    if (imgWidth === 0 || imgHeight === 0) {
        console.warn('fitToScreen: 图片尺寸为0');
        return;
    }
    
    // 计算适应屏幕的缩放比例
    const scaleX = (containerRect.width - 40) / imgWidth;
    const scaleY = (containerRect.height - 40) / imgHeight;
    let fitScale = Math.min(scaleX, scaleY);
    
    // 限制缩放范围
    fitScale = Math.min(maxZoom, Math.max(minZoom, fitScale));
    
    console.log('fitToScreen:', { fitScale, containerRect, imgWidth, imgHeight });
    
    currentZoom = fitScale;
    imagePosition = { x: 0, y: 0 };
    updateImageTransform();
    updateZoomPercent();
    // showToast(`已适应屏幕 ${Math.round(fitScale * 100)}%`);
}

// 更新图片变换（包含旋转）
function updateImageTransform() {
    if (viewerImage) {
        viewerImage.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.9, 0.4, 1.1)';
        if (currentRotation !== 0) {
            viewerImage.style.transform = `rotate(${currentRotation}deg) translate(${imagePosition.x}px, ${imagePosition.y}px) scale(${currentZoom})`;
        } else {
            viewerImage.style.transform = `translate(${imagePosition.x}px, ${imagePosition.y}px) scale(${currentZoom})`;
        }
    }
}

// 更新缩放百分比
function updateZoomPercent() {
    const zoomPercent = document.getElementById('zoomPercent');
    if (zoomPercent) {
        zoomPercent.textContent = `${Math.round(currentZoom * 100)}%`;
    }
}

// 放大
function zoomIn() {
    if (currentZoom < maxZoom) {
        currentZoom = Math.min(currentZoom + zoomStep, maxZoom);
        updateImageTransform();
        updateZoomPercent();
        if (viewerImage) {
            viewerImage.style.cursor = currentZoom > 1 ? 'grab' : 'default';
        }
    }
}

// 缩小
function zoomOut() {
    if (currentZoom > minZoom) {
        currentZoom = Math.max(currentZoom - zoomStep, minZoom);
        if (currentZoom <= 1) {
            imagePosition = { x: 0, y: 0 };
        }
        updateImageTransform();
        updateZoomPercent();
        if (viewerImage) {
            viewerImage.style.cursor = currentZoom > 1 ? 'grab' : 'default';
        }
    }
}

// 旋转照片
// 旋转照片 - 修复版
async function rotatePhoto(angle) {
    const media = viewerPhotos[currentViewerIndex];
    if (!media || media.isVideo) {
        showToast('视频不支持旋转');
        return;
    }
    
    // 显示加载提示
    showToast('正在旋转照片...', 2000);
    
    try {
        const response = await fetch(`/api/photo/${media.id}/rotate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ angle: angle, member: currentMember })
        });
        
        const result = await response.json();
        if (result.success) {
            // 重新加载图片（服务器已经旋转了图片）
            const newUrl = `/api/photo/${media.id}/file?t=${Date.now()}`;
            const img = document.getElementById('viewerImage');
            
            // 等待图片重新加载
            img.onload = () => {
                // 重置视觉旋转角度为0（因为图片本身已经旋转了）
                currentRotation = 0;
                updateImageTransform();
                showToast(`照片已旋转 ${angle} 度`);
            };
            img.src = newUrl;
        } else {
            showToast('旋转失败');
        }
    } catch (err) {
        console.error('旋转失败:', err);
        showToast('旋转失败');
    }
}

function rotateRight() {
    rotatePhoto(90);
}

function rotateLeft() {
    rotatePhoto(-90);
}

function resetRotation() {
    if (currentRotation === 0) {
        showToast('照片已经是原始方向');
        return;
    }
    // 重置到0度
    rotatePhoto(-currentRotation);
}

function rotateRight() {
    rotatePhoto(90);
}

function rotateLeft() {
    rotatePhoto(-90);
}

function resetRotation() {
    currentRotation = 0;
    updateImageTransform();
    showToast('已重置旋转角度');
}

// 打开查看器
async function openPhotoViewer(index) {
    // console.log('openPhotoViewer 调用, index:', index);
    
    if (!allPhotos || !allPhotos.length) {
        showToast('无法打开');
        return;
    }
    
    if (index < 0 || index >= allPhotos.length) {
        showToast('无法打开');
        return;
    }
    
    getViewerElements();
    
    if (!viewer) {
        showToast('查看器初始化失败');
        return;
    }
    
    currentViewerIndex = index;
    viewerPhotos = [...allPhotos];
    currentRotation = 0;  // 重置旋转
    
    await showMediaAtIndex(currentViewerIndex);
    viewer.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

// 显示媒体内容 - 手机端取消自动缩放
async function showMediaAtIndex(index) {
    const img = document.getElementById('viewerImage');
    const video = document.getElementById('videoPlayer');
    let container = document.getElementById('imageContainer');
    
    if (!container && img && img.parentElement) {
        container = img.parentElement;
        imageContainer = container;
    }
    
    const media = viewerPhotos[index];
    if (!media) return;
    
    const isVideo = media.isVideo === true || 
                    (media.fileName && /\.(mp4|mov|avi|mkv|webm)$/i.test(media.fileName));
    
    const fileUrl = `/api/photo/${media.id}/file`;
    
    if (!img && !video) {
        showToast('查看器组件缺失');
        return;
    }
    
    // 重置缩放和旋转
    currentZoom = 1;
    imagePosition = { x: 0, y: 0 };
    currentRotation = 0;
    originalImageWidth = 0;
    originalImageHeight = 0;
    
    if (img) {
        img.style.display = 'none';
        img.style.transform = '';
    }
    if (video) video.style.display = 'none';
    if (container) container.style.display = 'none';
    
    if (isVideo) {
        if (video) {
            if (container) container.style.display = 'none';
            video.style.display = 'block';
            video.src = fileUrl;
            video.load();
            video.play().catch(e => console.log('自动播放被阻止:', e));
            updateZoomPercent();
        }
    } else {
        if (img && container) {
            container.style.display = 'flex';
            img.style.display = 'block';
            img.src = fileUrl;
            
            img.onload = () => {
                console.log('图片加载成功，尺寸:', img.naturalWidth, 'x', img.naturalHeight);
                originalImageWidth = img.naturalWidth;
                originalImageHeight = img.naturalHeight;
                updateImageTransform();
                updateZoomPercent();
                
                // 手机端取消自动缩放，PC端保持自动适应
                if (!isMobile()) {
                    setTimeout(() => {
                        fitToScreen();
                    }, 50);
                } else {
                    console.log('手机模式：取消自动缩放');
                }
            };
            
            img.onerror = () => {
                console.error('图片加载失败');
                showToast('图片加载失败');
            };
        }
    }
    
    // 更新信息栏
    const viewerInfo = document.getElementById('viewerInfo');
    if (viewerInfo) {
        const typeIcon = isVideo ? '🎬' : '📷';
        const dateStr = media.shootDate || '未知日期';
        viewerInfo.innerHTML = `${typeIcon} ${dateStr} | ${index + 1} / ${viewerPhotos.length}`;
    }
    
    // 加载互动数据
    try {
        const response = await fetch(`/api/photo/${media.id}/interactions`);
        if (response.ok) {
            const interactions = await response.json();
            const likeBtn = document.querySelector('#viewerActions .like-btn');
            const favBtn = document.querySelector('#viewerActions .fav-btn');
            if (likeBtn) {
                likeBtn.innerHTML = `❤️ ${interactions.likeCount || 0}`;
                likeBtn.classList.toggle('active', interactions.likedBy?.[currentMember]);
            }
            if (favBtn) {
                favBtn.innerHTML = `⭐ ${interactions.favoriteCount || 0}`;
                favBtn.classList.toggle('active', interactions.favoritedBy?.[currentMember]);
            }
            const commentList = document.getElementById('commentList');
            if (commentList && interactions.comments) {
                commentList.innerHTML = interactions.comments.map(c => `
                    <div class="comment-item">
                        <span class="comment-member">${escapeHtml(c.member)}:</span>
                        <span>${escapeHtml(c.text)}</span>
                    </div>
                `).join('');
            }
        }
    } catch(e) {
        console.error('加载互动数据失败:', e);
    }
}

// 初始化缩放控件 - 确保按钮响应
function initZoomControls() {
    const zoomFitBtn = document.getElementById('zoomFit');
    const zoomInBtn = document.getElementById('zoomIn');
    const zoomOutBtn = document.getElementById('zoomOut');
    const zoomResetBtn = document.getElementById('zoomReset');
    const rotateLeftBtn = document.getElementById('rotateLeft');
    const rotateRightBtn = document.getElementById('rotateRight');
    
    if (zoomFitBtn) {
        zoomFitBtn.onclick = (e) => {
            e.preventDefault();
            console.log('适应屏幕按钮点击');
            fitToScreen();
        };
    }
    if (zoomInBtn) zoomInBtn.onclick = () => zoomIn();
    if (zoomOutBtn) zoomOutBtn.onclick = () => zoomOut();
    if (zoomResetBtn) zoomResetBtn.onclick = () => resetZoom();
    if (rotateLeftBtn) rotateLeftBtn.onclick = () => rotateLeft();
    if (rotateRightBtn) rotateRightBtn.onclick = () => rotateRight();
}

// 上一张
async function prevPhoto() {
    if (currentViewerIndex > 0) {
        currentViewerIndex--;
        await showMediaAtIndex(currentViewerIndex);
    } else {
        showToast('已经是第一个了');
    }
}

// 下一张
async function nextPhoto() {
    if (currentViewerIndex < viewerPhotos.length - 1) {
        currentViewerIndex++;
        await showMediaAtIndex(currentViewerIndex);
    } else {
        showToast('已经是最后一个了');
    }
}

// 关闭查看器
function closeViewer() {
    if (viewer) {
        viewer.style.display = 'none';
        document.body.style.overflow = '';
        const video = document.getElementById('videoPlayer');
        const img = document.getElementById('viewerImage');
        if (video) {
            video.pause();
            video.src = '';
        }
        if (img) {
            img.src = '';
        }
        resetZoom();
        currentRotation = 0;
    }
}

// 删除当前媒体
async function deleteCurrentMedia() {
    const confirmed = confirm('⚠️ 确定要删除这个文件吗？');
    if (!confirmed) return;
    
    const password = prompt('🔐 删除需要管理员密码：');
    if (!password) return;
    
    const media = viewerPhotos[currentViewerIndex];
    if (!media) return;
    
    try {
        const response = await fetch(`/api/photo/${media.id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ member: currentMember, password: password })
        });
        const result = await response.json();
        if (result.success) {
            showToast('✅ 已移至回收站');
            closeViewer();
            if (window.refreshGallery) await refreshGallery();
        } else if (response.status === 403) {
            showToast('❌ 密码错误');
        } else {
            showToast('❌ 删除失败');
        }
    } catch (err) {
        showToast('❌ 删除失败');
    }
}

// 点赞
async function likeCurrentMedia() {
    const media = viewerPhotos[currentViewerIndex];
    const response = await fetch(`/api/photo/${media.id}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member: currentMember })
    });
    const result = await response.json();
    if (result.success) {
        const likeBtn = document.querySelector('#viewerActions .like-btn');
        if (likeBtn) {
            likeBtn.innerHTML = `❤️ ${result.likeCount}`;
            likeBtn.classList.toggle('active', result.isLiked);
        }
        showToast(result.isLiked ? '❤️ 点赞成功' : '取消点赞');
    }
}

// 收藏
async function favoriteCurrentMedia() {
    const media = viewerPhotos[currentViewerIndex];
    const response = await fetch(`/api/photo/${media.id}/favorite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member: currentMember })
    });
    const result = await response.json();
    if (result.success) {
        const favBtn = document.querySelector('#viewerActions .fav-btn');
        if (favBtn) {
            favBtn.innerHTML = `⭐ ${result.favoriteCount}`;
            favBtn.classList.toggle('active', result.isFavorited);
        }
        showToast(result.isFavorited ? '⭐ 收藏成功' : '取消收藏');
    }
}

// 添加评论
async function addComment() {
    const input = document.getElementById('commentInput');
    const comment = input?.value?.trim();
    if (!comment) {
        showToast('请输入评论内容');
        return;
    }
    const media = viewerPhotos[currentViewerIndex];
    const response = await fetch(`/api/photo/${media.id}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ member: currentMember, comment: comment })
    });
    const result = await response.json();
    if (result.success) {
        const commentList = document.getElementById('commentList');
        if (commentList) {
            commentList.innerHTML = result.comments.map(c => `
                <div class="comment-item">
                    <span class="comment-member">${escapeHtml(c.member)}:</span>
                    <span>${escapeHtml(c.text)}</span>
                </div>
            `).join('');
        }
        if (input) input.value = '';
        showToast('评论已发送');
    }
}

// 拖拽功能
function startDrag(e) {
    if (currentZoom <= 1) return;
    e.preventDefault();
    isDragging = true;
    dragStart = {
        x: e.clientX - imagePosition.x,
        y: e.clientY - imagePosition.y
    };
    if (viewerImage) {
        viewerImage.style.cursor = 'grabbing';
        viewerImage.style.transition = 'none';
    }
}

function onDrag(e) {
    if (!isDragging || currentZoom <= 1) return;
    e.preventDefault();
    imagePosition = {
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
    };
    updateImageTransform();
}

function endDrag() {
    isDragging = false;
    if (viewerImage) {
        viewerImage.style.cursor = currentZoom > 1 ? 'grab' : 'default';
        viewerImage.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.9, 0.4, 1.1)';
    }
}

// 触摸缩放
let initialDistance = 0;
let initialZoom = 1;

function getTouchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

function handleTouchStart(e) {
    if (e.touches.length === 2) {
        e.preventDefault();
        initialDistance = getTouchDistance(e.touches);
        initialZoom = currentZoom;
    } else if (e.touches.length === 1 && currentZoom > 1) {
        isDragging = true;
        dragStart = {
            x: e.touches[0].clientX - imagePosition.x,
            y: e.touches[0].clientY - imagePosition.y
        };
    }
}

function handleTouchMove(e) {
    if (e.touches.length === 2 && initialDistance > 0) {
        e.preventDefault();
        const newDistance = getTouchDistance(e.touches);
        const scale = newDistance / initialDistance;
        let newZoom = initialZoom * scale;
        newZoom = Math.min(maxZoom, Math.max(minZoom, newZoom));
        if (newZoom !== currentZoom) {
            currentZoom = newZoom;
            if (currentZoom <= 1) {
                imagePosition = { x: 0, y: 0 };
            }
            updateImageTransform();
            updateZoomPercent();
        }
    } else if (e.touches.length === 1 && isDragging && currentZoom > 1) {
        e.preventDefault();
        imagePosition = {
            x: e.touches[0].clientX - dragStart.x,
            y: e.touches[0].clientY - dragStart.y
        };
        updateImageTransform();
    }
}

function handleTouchEnd(e) {
    isDragging = false;
    initialDistance = 0;
    
    const now = Date.now();
    if (lastTap && (now - lastTap) < 300) {
        resetZoom();
    }
    lastTap = now;
}

let lastTap = 0;

function handleDoubleClick(e) {
    e.preventDefault();
    resetZoom();
}

// 键盘事件
function handleViewerKeydown(e) {
    if (!viewer) return;
    const viewerDisplay = window.getComputedStyle(viewer).display;
    if (viewerDisplay !== 'flex') return;
    
    switch(e.key) {
        case 'ArrowLeft': e.preventDefault(); prevPhoto(); break;
        case 'ArrowRight': e.preventDefault(); nextPhoto(); break;
        case 'Escape': closeViewer(); break;
        case '+': case '=': e.preventDefault(); zoomIn(); break;
        case '-': e.preventDefault(); zoomOut(); break;
        case '0': e.preventDefault(); resetZoom(); break;
        case 'f': case 'F': e.preventDefault(); fitToScreen(); break;
        case 'r': case 'R': e.preventDefault(); rotateRight(); break;
    }
}

// 初始化查看器
function initViewer() {
    getViewerElements();
    if (!viewer) return;
    
    document.getElementById('viewerClose')?.addEventListener('click', closeViewer);
    document.getElementById('viewerPrev')?.addEventListener('click', prevPhoto);
    document.getElementById('viewerNext')?.addEventListener('click', nextPhoto);
    document.getElementById('viewerDelete')?.addEventListener('click', deleteCurrentMedia);
    document.getElementById('submitComment')?.addEventListener('click', addComment);
    document.querySelector('#viewerActions .like-btn')?.addEventListener('click', likeCurrentMedia);
    document.querySelector('#viewerActions .fav-btn')?.addEventListener('click', favoriteCurrentMedia);
    
    // 旋转按钮
    document.getElementById('rotateLeft')?.addEventListener('click', rotateLeft);
    document.getElementById('rotateRight')?.addEventListener('click', rotateRight);
    
    // 缩放按钮
    document.getElementById('zoomFit')?.addEventListener('click', fitToScreen);
    document.getElementById('zoomIn')?.addEventListener('click', zoomIn);
    document.getElementById('zoomOut')?.addEventListener('click', zoomOut);
    document.getElementById('zoomReset')?.addEventListener('click', resetZoom);
    
    // 拖拽
    if (viewerImage) {
        viewerImage.addEventListener('mousedown', startDrag);
        window.addEventListener('mousemove', onDrag);
        window.addEventListener('mouseup', endDrag);
    }
    
    // 触摸
    const container = document.getElementById('imageContainer');
    if (container) {
        container.addEventListener('touchstart', handleTouchStart, { passive: false });
        container.addEventListener('touchmove', handleTouchMove, { passive: false });
        container.addEventListener('touchend', handleTouchEnd);
        container.addEventListener('dblclick', handleDoubleClick);
    }
    
    document.addEventListener('keydown', handleViewerKeydown);
    // console.log('查看器初始化完成');
}

window.openPhotoViewer = openPhotoViewer;
window.initViewer = initViewer;
// console.log('viewer.js 加载完成，openPhotoViewer 已注册');