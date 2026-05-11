// 照片墙模块 - 虚拟滚动 + 分页加载
let allPhotos = [];
let currentFilter = 'all';
let currentPage = 1;
let totalPages = 1;
let isLoading = false;
let hasMore = true;
let currentDateFilter = { year: null, month: null, day: null };
let availableDates = { years: [], months: [], days: [] };
let photoWallEl = null;

// 滚动加载配置
const LOAD_MORE_THRESHOLD = 500; // 距离底部500px时加载更多

// 获取元素
function getPhotoWall() {
    if (!photoWallEl) {
        photoWallEl = document.getElementById('photoWall');
    }
    return photoWallEl;
}

// 从照片中提取可用日期
function extractAvailableDates(photos) {
    const yearsSet = new Set();
    const monthsSet = new Set();
    const daysSet = new Set();

    for (const photo of photos) {
        const date = photo.shootDate;
        if (date && date !== '未知日期') {
            const parts = date.split('-');
            if (parts.length === 3) {
                const year = parts[0];
                const month = parts[1];
                const day = parts[2];
                yearsSet.add(year);
                if (!currentDateFilter.year || currentDateFilter.year === year) {
                    monthsSet.add(`${year}-${month}`);
                }
                if ((!currentDateFilter.year || currentDateFilter.year === year) &&
                    (!currentDateFilter.month || currentDateFilter.month === month)) {
                    daysSet.add(`${year}-${month}-${day}`);
                }
            }
        }
    }

    return {
        years: Array.from(yearsSet).sort().reverse(),
        months: Array.from(monthsSet).sort().reverse(),
        days: Array.from(daysSet).sort().reverse()
    };
}

// 更新日期选择器选项
function updateDatePickerOptions(photos) {
    const available = extractAvailableDates(photos);
    availableDates = available;

    // 更新年份下拉框
    const yearDropdown = document.getElementById('yearDropdown');
    if (yearDropdown) {
        yearDropdown.innerHTML = '<div class="picker-dropdown-item" data-year="all">全部</div>';
        available.years.forEach(year => {
            const item = document.createElement('div');
            item.className = 'picker-dropdown-item';
            if (currentDateFilter.year === year) item.classList.add('selected');
            item.textContent = year;
            item.dataset.year = year;
            yearDropdown.appendChild(item);
        });
    }

    // 更新月份下拉框
    const monthDropdown = document.getElementById('monthDropdown');
    if (monthDropdown) {
        monthDropdown.innerHTML = '<div class="picker-dropdown-item" data-month="all">全部</div>';
        available.months.forEach(monthKey => {
            const month = monthKey.split('-')[1];
            const item = document.createElement('div');
            item.className = 'picker-dropdown-item';
            if (currentDateFilter.month === month) item.classList.add('selected');
            item.textContent = `${month}月`;
            item.dataset.month = month;
            monthDropdown.appendChild(item);
        });
    }

    // 更新日下拉框
    const dayDropdown = document.getElementById('dayDropdown');
    if (dayDropdown) {
        dayDropdown.innerHTML = '<div class="picker-dropdown-item" data-day="all">全部</div>';
        available.days.forEach(dayKey => {
            const day = dayKey.split('-')[2];
            const item = document.createElement('div');
            item.className = 'picker-dropdown-item';
            if (currentDateFilter.day === day) item.classList.add('selected');
            item.textContent = `${day}日`;
            item.dataset.day = day;
            dayDropdown.appendChild(item);
        });
    }

    // 更新显示值
    const yearValue = document.getElementById('yearValue');
    const monthValue = document.getElementById('monthValue');
    const dayValue = document.getElementById('dayValue');

    if (yearValue) yearValue.textContent = currentDateFilter.year || '全部';
    if (monthValue) monthValue.textContent = currentDateFilter.month ? `${currentDateFilter.month}月` : '全部';
    if (dayValue) dayValue.textContent = currentDateFilter.day ? `${currentDateFilter.day}日` : '全部';
}



// 按日期分组
function groupPhotosByDate(photos) {
    const groups = new Map();
    for (const photo of photos) {
        const date = photo.shootDate || '未知日期';
        if (!groups.has(date)) groups.set(date, []);
        groups.get(date).push(photo);
    }
    const sortedGroups = Array.from(groups.keys()).sort((a, b) => b.localeCompare(a));
    return sortedGroups.map(date => ({ date, photos: groups.get(date) }));
}

// 渲染单张卡片
function renderMediaCard(media, index) {
    const thumbUrl = `/api/photo/${media.id}/thumbnail`;
    const isVideo = media.isVideo === true;

    let mediaHtml = '';
    if (isVideo) {
        mediaHtml = `
            <video class="photo-img" preload="metadata" muted>
                <source src="${thumbUrl}" type="video/mp4">
            </video>
            <div class="video-play-icon">▶</div>
        `;
    } else {
        mediaHtml = `
            <img class="photo-img" src="${thumbUrl}" loading="lazy"
                 onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\'%3E%3Crect width=\'100%25\' height=\'100%25\' fill=\'%23333\'/%3E%3Ctext x=\'50%25\' y=\'50%25\' text-anchor=\'middle\' fill=\'white\'%3E📷%3C/text%3E%3C/svg%3E'">
        `;
    }

    let deviceInfo = '';
    if (media.cameraMake && media.cameraModel) {
        deviceInfo = `<span class="exif-item">📱 ${escapeHtml(media.cameraMake)} ${escapeHtml(media.cameraModel)}</span>`;
    } else if (media.cameraModel) {
        deviceInfo = `<span class="exif-item">📱 ${escapeHtml(media.cameraModel)}</span>`;
    }

    let paramInfo = '';
    if (media.aperture) paramInfo += `<span class="exif-item">🔘 ${media.aperture}</span>`;
    if (media.shutterSpeed) paramInfo += `<span class="exif-item">⚡ ${media.shutterSpeed}</span>`;
    if (media.iso) paramInfo += `<span class="exif-item">🎚️ ISO${media.iso}</span>`;

    return `
        <div class="photo-card" data-id="${media.id}" data-index="${index}">
            ${mediaHtml}
            <div class="photo-info">
                <div class="photo-exif">
                    ${deviceInfo}
                    ${paramInfo}
                </div>
                <div class="photo-actions">
                    <button class="photo-action-btn like-btn" data-id="${media.id}">❤️ <span class="like-count">0</span></button>
                    <button class="photo-action-btn fav-btn" data-id="${media.id}">⭐ <span class="fav-count">0</span></button>
                    <button class="photo-action-btn delete-btn" data-id="${media.id}">🗑️</button>
                </div>
            </div>
        </div>
    `;
}



// 渲染照片墙
async function renderPhotoWall() {
    const container = getPhotoWall();
    if (!container) return;

    if (allPhotos.length === 0) {
        let emptyMsg = '✨ 暂无内容';
        if (currentFilter === 'liked') emptyMsg = '❤️ 还没有点赞的内容';
        else if (currentFilter === 'favorited') emptyMsg = '⭐ 还没有收藏的内容';
        else if (currentFilter === 'commented') emptyMsg = '💬 还没有评论的内容';
        container.innerHTML = `<div class="empty-message">${emptyMsg}</div>`;
        return;
    }

    const groupedPhotos = groupPhotosByDate(allPhotos);

    let html = '';
    for (const group of groupedPhotos) {
        html += `
            <div class="date-group">
                <div class="date-header">📅 ${group.date} <span>${group.photos.length}张</span></div>
                <div class="photo-row">
        `;

        for (let i = 0; i < group.photos.length; i++) {
            const media = group.photos[i];
            html += renderMediaCard(media, allPhotos.findIndex(p => p.id === media.id));
        }

        html += `</div></div>`;
    }

    // 添加加载更多指示器
    if (hasMore) {
        html += `<div id="loadMoreTrigger" class="load-more-trigger">📷 滚动加载更多...</div>`;
    } else if (allPhotos.length > 0) {
        html += `<div class="load-more-trigger">✅ 已加载全部 ${allPhotos.length} 张照片</div>`;
    }

    container.innerHTML = html;

    // 绑定事件
    bindEvents();

    // 加载互动数据（只加载当前显示的照片）
    await loadInteractionsForPhotos();
}

// 绑定事件
function bindEvents() {
    // 删除按钮
    document.querySelectorAll('.delete-btn').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            const mediaId = btn.dataset.id;
            if (!mediaId) return;

            const confirmed = confirm('⚠️ 确定要删除这个文件吗？');
            if (!confirmed) return;

            const password = prompt('🔐 删除需要管理员密码：');
            if (!password) return;

            try {
                const response = await fetch(`/api/photo/${mediaId}`, {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ member: currentMember, password: password })
                });
                const result = await response.json();
                if (result.success) {
                    showToast('✅ 已移至回收站');
                    await refreshGallery();
                } else if (response.status === 403) {
                    showToast('❌ 密码错误');
                } else {
                    showToast('❌ 删除失败');
                }
            } catch (err) {
                showToast('❌ 删除失败');
            }
        };
    });

    // 卡片点击
    document.querySelectorAll('.photo-card').forEach(card => {
        card.onclick = (e) => {
            if (e.target.classList?.contains('like-btn') ||
                e.target.classList?.contains('fav-btn') ||
                e.target.classList?.contains('delete-btn')) {
                return;
            }
            const index = parseInt(card.dataset.index);
            if (!isNaN(index) && window.openPhotoViewer) {
                window.openPhotoViewer(index);
            } else {
                console.error('openPhotoViewer 未定义');
                showToast('查看器未初始化，请刷新页面');
            }
        };
    });
}

// 滚动加载更多
function initInfiniteScroll() {
    const container = document.getElementById('virtualScrollContainer');
    if (!container) return;

    let scrollTimeout;

    container.addEventListener('scroll', () => {
        if (scrollTimeout) clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            const scrollTop = container.scrollTop;
            const scrollHeight = container.scrollHeight;
            const clientHeight = container.clientHeight;

            if (scrollTop + clientHeight >= scrollHeight - LOAD_MORE_THRESHOLD) {
                if (hasMore && !isLoading) {
                    loadPhotos(false);
                }
            }
        }, 100);
    });
}

// 加载互动数据（优化：只加载可见照片）
async function loadInteractionsForPhotos() {
    const visibleCards = document.querySelectorAll('.photo-card');
    const visibleIds = Array.from(visibleCards).map(card => card.dataset.id);

    for (const photoId of visibleIds) {
        try {
            const response = await fetch(`/api/photo/${photoId}/interactions`);
            if (response.ok) {
                const data = await response.json();
                const likeBtn = document.querySelector(`.like-btn[data-id="${photoId}"]`);
                const favBtn = document.querySelector(`.fav-btn[data-id="${photoId}"]`);
                if (likeBtn) {
                    const span = likeBtn.querySelector('.like-count');
                    if (span) span.innerText = data.likeCount || 0;
                    if (currentMember && data.likedBy && data.likedBy[currentMember]) {
                        likeBtn.classList.add('active');
                    }
                }
                if (favBtn) {
                    const span = favBtn.querySelector('.fav-count');
                    if (span) span.innerText = data.favoriteCount || 0;
                    if (currentMember && data.favoritedBy && data.favoritedBy[currentMember]) {
                        favBtn.classList.add('active');
                    }
                }
            }
        } catch (e) { }
    }

    // 绑定点赞事件
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            const photoId = btn.dataset.id;
            if (!photoId || !currentMember) return;

            try {
                const response = await fetch(`/api/photo/${photoId}/like`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ member: currentMember })
                });
                const result = await response.json();
                if (result.success) {
                    const span = btn.querySelector('.like-count');
                    if (span) span.innerText = result.likeCount;
                    btn.classList.toggle('active', result.isLiked);
                    showToast(result.isLiked ? '❤️ 点赞成功' : '取消点赞');
                }
            } catch (err) {
                showToast('操作失败');
            }
        };
    });

    // 绑定收藏事件
    document.querySelectorAll('.fav-btn').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            const photoId = btn.dataset.id;
            if (!photoId || !currentMember) return;

            try {
                const response = await fetch(`/api/photo/${photoId}/favorite`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ member: currentMember })
                });
                const result = await response.json();
                if (result.success) {
                    const span = btn.querySelector('.fav-count');
                    if (span) span.innerText = result.favoriteCount;
                    btn.classList.toggle('active', result.isFavorited);
                    showToast(result.isFavorited ? '⭐ 收藏成功' : '取消收藏');
                }
            } catch (err) {
                showToast('操作失败');
            }
        };
    });
}

// 切换筛选
async function setFilter(filter) {
    currentFilter = filter;
    currentPage = 1;
    hasMore = true;
    document.querySelectorAll('.filter-btn').forEach(btn => {
        if (btn.dataset.filter === filter) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    await loadPhotos(true);
}


// 获取实际存在的日期数据
async function fetchExistingDates() {
    try {
        const response = await fetch('/api/photos/stats');
        if (response.ok) {
            const stats = await response.json();
            return stats;
        }
    } catch (err) {
        console.error('获取日期统计失败:', err);
    }
    return { years: [], months: {}, days: {} };
}

// 初始化日期选择器 - 只显示存在的日期
async function initDatePicker() {
    const yearPicker = document.getElementById('yearPicker');
    const monthPicker = document.getElementById('monthPicker');
    const dayPicker = document.getElementById('dayPicker');
    const clearBtn = document.getElementById('clearDateFilter');

    // 获取实际存在的日期数据
    const dateStats = await fetchExistingDates();
    const existingYears = dateStats.years || [];
    const existingMonths = dateStats.months || {};
    const existingDays = dateStats.days || {};

    // 关闭所有下拉框的函数
    window.closeAllDatePickers = function () {
        document.querySelectorAll('.date-picker').forEach(picker => {
            picker.classList.remove('active');
        });
        // 移除所有 fixed 定位的下拉框
        document.querySelectorAll('.picker-dropdown-fixed').forEach(dropdown => {
            dropdown.remove();
        });
    };

    // 显示下拉框（使用 fixed 定位）
    function showDropdown(picker, items, onSelect) {
        // 关闭其他下拉框
        closeAllDatePickers();

        if (!items || items.length === 0) {
            showToast('没有可选的日期');
            return;
        }

        // 获取 picker 的位置
        const rect = picker.getBoundingClientRect();

        // 创建下拉框
        const dropdown = document.createElement('div');
        dropdown.className = 'picker-dropdown picker-dropdown-fixed';
        dropdown.style.position = 'fixed';
        dropdown.style.top = `${rect.bottom + 5}px`;
        dropdown.style.left = `${rect.left}px`;
        dropdown.style.minWidth = `${rect.width}px`;
        dropdown.style.maxHeight = '200px';
        dropdown.style.overflowY = 'auto';
        dropdown.style.background = '#1a1e2c';
        dropdown.style.borderRadius = '12px';
        dropdown.style.border = '1px solid #3b6eff';
        dropdown.style.zIndex = '10000';
        dropdown.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';

        // 添加选项
        items.forEach(item => {
            const option = document.createElement('div');
            option.className = 'picker-dropdown-item';
            if (item.selected) option.classList.add('selected');
            option.textContent = item.label;
            option.onclick = (e) => {
                e.stopPropagation();
                onSelect(item.value);
                dropdown.remove();
                picker.classList.remove('active');
            };
            dropdown.appendChild(option);
        });

        document.body.appendChild(dropdown);

        // 点击其他地方关闭
        const closeHandler = (e) => {
            if (!dropdown.contains(e.target) && !picker.contains(e.target)) {
                dropdown.remove();
                document.removeEventListener('click', closeHandler);
            }
        };
        setTimeout(() => {
            document.addEventListener('click', closeHandler);
        }, 100);
    }

    // 年份选择器 - 只显示有照片的年份
    if (yearPicker) {
        yearPicker.addEventListener('click', async (e) => {
            e.stopPropagation();

            // 重新获取最新的日期数据
            const stats = await fetchExistingDates();
            const years = stats.years || [];

            const items = [{ label: '全部', value: null, selected: !currentDateFilter.year }];
            years.forEach(year => {
                items.push({
                    label: `${year}年`,
                    value: year,
                    selected: currentDateFilter.year === year
                });
            });

            if (items.length === 1) {
                showToast('暂无照片');
                return;
            }

            showDropdown(yearPicker, items, (year) => {
                setDateFilter(year, null, null);
            });
        });
    }

    // 月份选择器 - 根据选中的年份显示有照片的月份
    if (monthPicker) {
        monthPicker.addEventListener('click', async (e) => {
            e.stopPropagation();

            if (!currentDateFilter.year) {
                showToast('请先选择年份');
                return;
            }

            // 获取该年份有照片的月份
            const stats = await fetchExistingDates();
            const months = stats.months?.[currentDateFilter.year] || [];

            const items = [{ label: '全部', value: null, selected: !currentDateFilter.month }];
            months.forEach(month => {
                items.push({
                    label: `${parseInt(month)}月`,
                    value: month,
                    selected: currentDateFilter.month === month
                });
            });

            if (items.length === 1) {
                showToast('该年份没有照片');
                return;
            }

            showDropdown(monthPicker, items, (month) => {
                setDateFilter(currentDateFilter.year, month, null);
            });
        });
    }

    // 日选择器 - 根据选中的年月显示有照片的日期
    if (dayPicker) {
        dayPicker.addEventListener('click', async (e) => {
            e.stopPropagation();

            if (!currentDateFilter.year || !currentDateFilter.month) {
                showToast('请先选择年份和月份');
                return;
            }

            // 获取该年月有照片的日期
            const key = `${currentDateFilter.year}-${currentDateFilter.month}`;
            const stats = await fetchExistingDates();
            const days = stats.days?.[key] || [];

            const items = [{ label: '全部', value: null, selected: !currentDateFilter.day }];
            days.forEach(day => {
                items.push({
                    label: `${parseInt(day)}日`,
                    value: day,
                    selected: currentDateFilter.day === day
                });
            });

            if (items.length === 1) {
                showToast('该月份没有照片');
                return;
            }

            showDropdown(dayPicker, items, (day) => {
                setDateFilter(currentDateFilter.year, currentDateFilter.month, day);
            });
        });
    }

    // 清除按钮
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            clearDateFilter();
        });
    }

    // 点击页面其他地方关闭所有下拉框
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.date-picker')) {
            closeAllDatePickers();
        }
    });
}

// 修复 setDateFilter 函数
async function setDateFilter(year, month, day) {
    // console.log('设置日期筛选:', { year, month, day });

    currentDateFilter = { year, month, day };
    currentPage = 1;
    hasMore = true;

    // 更新显示值
    const yearValue = document.getElementById('yearValue');
    const monthValue = document.getElementById('monthValue');
    const dayValue = document.getElementById('dayValue');

    if (yearValue) yearValue.textContent = year || '全部';
    if (monthValue) monthValue.textContent = month ? `${parseInt(month)}月` : '全部';
    if (dayValue) dayValue.textContent = day ? `${parseInt(day)}日` : '全部';

    // 重新加载照片
    await loadPhotos(true);
}

// 修复 clearDateFilter 函数
function clearDateFilter() {
    setDateFilter(null, null, null);
}

// 修复 loadPhotos 函数中的日期参数传递
async function loadPhotos(reset = true) {
    if (isLoading) return;

    if (reset) {
        currentPage = 1;
        allPhotos = [];
        hasMore = true;
        const container = getPhotoWall();
        if (container) container.innerHTML = '<div class="loading">🖼️ 加载中...</div>';
    }

    if (!hasMore) return;

    isLoading = true;

    try {
        let url = `/api/photos?page=${currentPage}&limit=50&filter=${currentFilter}`;
        if (currentMember) url += `&member=${encodeURIComponent(currentMember)}`;

        // 添加日期筛选参数（确保值有效）
        if (currentDateFilter.year && currentDateFilter.year !== 'null' && currentDateFilter.year !== 'undefined') {
            url += `&year=${currentDateFilter.year}`;
        }
        if (currentDateFilter.month && currentDateFilter.month !== 'null' && currentDateFilter.month !== 'undefined') {
            url += `&month=${currentDateFilter.month}`;
        }
        if (currentDateFilter.day && currentDateFilter.day !== 'null' && currentDateFilter.day !== 'undefined') {
            url += `&day=${currentDateFilter.day}`;
        }

        // console.log('请求URL:', url);

        const response = await fetch(url);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('服务器错误:', errorText);
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();

        if (reset) {
            allPhotos = result.photos || [];
        } else {
            allPhotos = [...allPhotos, ...(result.photos || [])];
        }

        totalPages = result.totalPages || 1;
        hasMore = result.hasMore || false;
        currentPage++;

        await renderPhotoWall();

        const statsBadge = document.getElementById('statsBadge');
        if (statsBadge) {
            let filterText = '';
            if (currentFilter === 'liked') filterText = '❤️ 我点赞的';
            else if (currentFilter === 'favorited') filterText = '⭐ 我收藏的';
            else if (currentFilter === 'commented') filterText = '💬 我评论的';
            else filterText = '📷 全部';

            let dateText = '';
            if (currentDateFilter.year) dateText += `${currentDateFilter.year}年`;
            if (currentDateFilter.month) dateText += `${currentDateFilter.month}月`;
            if (currentDateFilter.day) dateText += `${currentDateFilter.day}日`;
            if (dateText) dateText = ` (${dateText})`;

            statsBadge.innerText = `${filterText} ${result.total || 0} 张${dateText} (已加载 ${allPhotos.length})`;
        }

    } catch (err) {
        console.error('加载失败:', err);
        const container = getPhotoWall();
        if (container && reset) {
            container.innerHTML = `<div class="empty-message">❌ 加载失败: ${err.message}</div>`;
        }
    } finally {
        isLoading = false;
    }
}


function closeAllDatePickers() {
    document.querySelectorAll('.date-picker').forEach(picker => {
        picker.classList.remove('active');
    });
}

// 刷新时重置日期筛选
async function refreshGallery() {
    currentDateFilter = { year: null, month: null, day: null };
    currentPage = 1;
    hasMore = true;
    // 更新显示
    const yearValue = document.getElementById('yearValue');
    const monthValue = document.getElementById('monthValue');
    const dayValue = document.getElementById('dayValue');
    if (yearValue) yearValue.textContent = '全部';
    if (monthValue) monthValue.textContent = '全部';
    if (dayValue) dayValue.textContent = '全部';
    await loadPhotos(true);
    showToast('刷新完成');
}

// 在 loadGallery 中初始化日期选择器
// 在 loadGallery 函数中添加一个简单的回调
async function loadGallery() {
    await loadPhotos(true);
    initInfiniteScroll();
    setTimeout(async () => {
        await initDatePicker();
    }, 500);

    // 简单的重新绑定机制（如果需要）
    const photoWall = document.getElementById('photoWall');
    if (photoWall) {
        // 使用 MutationObserver 监听变化
        const wallObserver = new MutationObserver(() => {
            // 照片墙内容变化时的处理
            console.log('照片墙已更新');
        });
        wallObserver.observe(photoWall, { childList: true, subtree: true });
    }
}

// 创建筛选栏
function createFilterBar() {
    const filterBar = document.getElementById('filterBar');
    if (!filterBar) return;

    filterBar.querySelectorAll('.filter-btn').forEach(btn => {
        btn.onclick = () => setFilter(btn.dataset.filter);
    });
}

// 样式
function addLargeIconStyles() {
    if (document.getElementById('gallery-styles')) return;

    const style = document.createElement('style');
    style.id = 'gallery-styles';
    // style.textContent = `
    // .like-btn, .fav-btn, .delete-btn {
    //     font-size: 0.9rem !important;
    //     padding: 5px 10px !important;
    //     min-width: 50px;
    // }
    // .delete-btn {
    //     background: rgba(220, 53, 69, 0.2) !important;
    // }
    // .delete-btn:hover {
    //     background: rgba(220, 53, 69, 0.4) !important;
    // }
    // .video-play-icon {
    //     position: absolute;
    //     top: 50%;
    //     left: 50%;
    //     transform: translate(-50%, -50%);
    //     width: 50px;
    //     height: 50px;
    //     background: rgba(0,0,0,0.6);
    //     border-radius: 50%;
    //     display: flex;
    //     align-items: center;
    //     justify-content: center;
    //     font-size: 24px;
    //     color: white;
    //     pointer-events: none;
    // }
    // .photo-card {
    //     position: relative;
    //     cursor: pointer;
    // }
    // .photo-actions {
    //     display: flex;
    //     gap: 6px;
    //     flex-wrap: wrap;
    //     justify-content: center;
    //     margin-top: 6px;
    //     padding-top: 6px;
    //     border-top: 1px solid #2e3a48;
    // }
    // .load-more-trigger {
    //     text-align: center;
    //     padding: 20px;
    //     color: #aaa;
    //     font-size: 0.9rem;
    // }
    // `;
    document.head.appendChild(style);
}

// 导出
window.loadGallery = loadGallery;
window.refreshGallery = refreshGallery;
window.setFilter = setFilter;
window.createFilterBar = createFilterBar;
window.addLargeIconStyles = addLargeIconStyles;
window.setDateFilter = setDateFilter;