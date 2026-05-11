// 用户认证模块
let currentMember = null;

// 获取当前用户
function getCurrentMember() {
    return currentMember;
}

// 设置当前用户
function setCurrentMember(member) {
    currentMember = member;
    localStorage.setItem('family_album_member', member);
}

// 检查是否已登录
function isLoggedIn() {
    return currentMember !== null;
}

// 登出
function logout() {
    currentMember = null;
    localStorage.removeItem('family_album_member');
}

// 尝试自动登录
function tryAutoLogin() {
    const savedMember = localStorage.getItem('family_album_member');
    if (savedMember && CONFIG.FAMILY_MEMBERS.includes(savedMember)) {
        currentMember = savedMember;
        return true;
    }
    return false;
}

// 显示登录界面
function showLoginScreen() {
    const loginScreen = document.getElementById('loginScreen');
    if (loginScreen) {
        loginScreen.style.display = 'flex';
    }
}

// 隐藏登录界面
function hideLoginScreen() {
    const loginScreen = document.getElementById('loginScreen');
    if (loginScreen) {
        loginScreen.style.display = 'none';
    }
}

// 显示主应用
function showMainApp() {
    const mainApp = document.getElementById('mainApp');
    if (mainApp) {
        mainApp.style.display = 'block';
    }
    const userDisplay = document.getElementById('currentUserDisplay');
    if (userDisplay && currentMember) {
        userDisplay.innerText = `当前用户: ${currentMember}`;
    }
}

// 初始化家庭成员选择器
function initFamilyMembers() {
    const container = document.getElementById('familyMembers');
    if (!container) return;
    
    container.innerHTML = '';
    CONFIG.FAMILY_MEMBERS.forEach(member => {
        const avatar = getMemberAvatar(member);
        const card = document.createElement('div');
        card.className = 'member-card';
        card.setAttribute('data-member', member);
        card.innerHTML = `
            <div class="member-avatar">${avatar}</div>
            <div class="member-name">${member}</div>
        `;
        card.addEventListener('click', () => {
            setCurrentMember(member);
            hideLoginScreen();
            showMainApp();
            if (window.loadGallery) {
                window.loadGallery();
            }
            showToast(`欢迎回来，${member}！`);
        });
        container.appendChild(card);
    });
}

// 获取成员头像
function getMemberAvatar(member) {
    const avatars = {
        '爸爸': '👨',
        '妈妈': '👩',
        '爷爷': '👴',
        '奶奶': '👵',
        '姐姐': '👧',
        '弟弟': '👦'
    };
    return avatars[member] || '👤';
}