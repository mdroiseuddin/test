const { useState, useEffect, useRef, useMemo, useCallback } = React;

/* ============================================================================
   1. GLOBAL CONFIGURATION & ARCHITECTURE CONSTANTS
   Ready for Bangladesh City-Based Multi-Vendor E-Commerce & Local Services
============================================================================ */
const API_URL = 'https://script.google.com/macros/s/AKfycbxysqx7gymV_FY0gWBKN7YybASYXnHaLqiceZq7Mfbq1uOdzynRyaZt13fjNtCiZRZM/exec';

const APP_CONFIG = {
    brandName: 'Faridpur IT Institute',
    platformTagline: 'Smart Workspace & City Service Platform',
    domain: 'faridpurit.com',
    supportPhone: '+8801642890942',
    supportWhatsApp: '8801642890942',
    storageKeys: {
        auth: 'faridpurit_auth',
        notes: 'fit_clean_notes_v1',
        trash: 'fit_clean_trash_v1',
        settings: 'fit_clean_settings_v1',
        chat: 'fit_clean_chat_v1',
        offlineQueue: 'faridpurit_offline_db'
    },
    trashRetentionDays: 30
};

const ROLES_CONFIG = {
    Admin: {
        label: 'Super Admin',
        badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        canManageSettings: true,
        canEmptyTrash: true,
        canAccessSystemAI: true,
        permissions: ['Full System Control', 'All Notes & Trash', 'System AI Access', 'Privacy & Security']
    },
    Manager: {
        label: 'City Manager',
        badgeColor: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
        canManageSettings: true,
        canEmptyTrash: true,
        canAccessSystemAI: true,
        permissions: ['Operations Control', 'Notes & Trash Management', 'System AI Access']
    },
    Vendor: {
        label: 'Vendor / Service Partner',
        badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        canManageSettings: true,
        canEmptyTrash: false,
        canAccessSystemAI: false,
        permissions: ['Store & Service Notes', 'Trash Recovery', 'Support AI Chat']
    },
    User: {
        label: 'Citizen / Member',
        badgeColor: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
        canManageSettings: true,
        canEmptyTrash: false,
        canAccessSystemAI: false,
        permissions: ['Personal Smart Notes', 'Trash Recovery', 'Support AI Chat']
    }
};

const BD_CITIES = [
    'Faridpur', 'Dhaka', 'Chattogram', 'Rajshahi', 'Khulna',
    'Sylhet', 'Barishal', 'Rangpur', 'Mymensingh', 'Cumilla',
    'Gazipur', 'Narayanganj', 'Bogura', 'Jessore', 'Cox\'s Bazar'
];

/* ============================================================================
   2. SOUND, CLIPBOARD, HTML SANITIZER & API HELPER FUNCTIONS
============================================================================ */
window.playSound = function (type = 'click') {
    try {
        const rawSettings = localStorage.getItem(APP_CONFIG.storageKeys.settings);
        if (rawSettings) {
            const parsed = JSON.parse(rawSettings);
            if (parsed && parsed.soundEnabled === false) return;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;
        if (type === 'click') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(580, now);
            osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
            gain.gain.setValueAtTime(0.06, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
            osc.start(now);
            osc.stop(now + 0.05);
        } else if (type === 'success') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.setValueAtTime(780, now + 0.07);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.start(now);
            osc.stop(now + 0.19);
        } else if (type === 'error' || type === 'cancel') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(240, now);
            osc.frequency.linearRampToValueAtTime(160, now + 0.14);
            gain.gain.setValueAtTime(0.06, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.start(now);
            osc.stop(now + 0.16);
        } else if (type === 'notification') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(660, now);
            osc.frequency.setValueAtTime(880, now + 0.08);
            gain.gain.setValueAtTime(0.07, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
            osc.start(now);
            osc.stop(now + 0.23);
        }
    } catch (e) {
        // Ignore browser autoplay restrictions silently
    }
};

function formatSafeChatHtml(rawText) {
    if (!rawText) return '';
    let safe = String(rawText)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    // Bold (**text**)
    safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>');
    // Inline code (`code`)
    safe = safe.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono-code text-[12px]">$1</code>');
    // Line breaks
    safe = safe.replace(/\n/g, '<br/>');
    return safe;
}

async function copyTextToClipboard(text, showToast) {
    const clean = String(text || '');
    if (!clean) return;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(clean);
        } else {
            const ta = document.createElement('textarea');
            ta.value = clean;
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        window.playSound('success');
        if (showToast) showToast('ক্লিপবোর্ডে কপি করা হয়েছে!', 'success');
    } catch (err) {
        if (showToast) showToast('কপি করা সম্ভব হয়নি', 'error');
    }
}

async function backendApiCall(action, payload = {}, auth = null) {
    // Check if preloader already prefetched dashboard data
    if (
        action === 'get_all_dashboard_data' &&
        window.__FIT_DASH_PREFETCH &&
        auth &&
        window.__FIT_DASH_PREFETCH_UID === auth.userId
    ) {
        try {
            const prefetched = await window.__FIT_DASH_PREFETCH;
            window.__FIT_DASH_PREFETCH = null;
            if (prefetched && typeof prefetched === 'object') {
                return prefetched;
            }
        } catch (e) {
            window.__FIT_DASH_PREFETCH = null;
        }
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);

    try {
        const bodyData = {
            action,
            ...payload,
            ...(auth ? { auth, token: auth.token, userId: auth.userId, role: auth.role } : {})
        };

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(bodyData),
            signal: controller.signal
        });
        clearTimeout(timer);

        const data = await response.json();
        return data;
    } catch (error) {
        clearTimeout(timer);
        return {
            status: 'offline_fallback',
            success: false,
            message: error.name === 'AbortError' ? 'সার্ভার রেসপন্স করতে দেরি করছে' : 'অফলাইন বা নেটওয়ার্ক সংযোগ বিচ্ছিন্ন'
        };
    }
}

/* ============================================================================
   3. REUSABLE UI PRIMITIVES (Icon, Modal, HeroBot, TypewriterMessage)
============================================================================ */
const Icon = React.memo(({ name, className = 'w-4 h-4' }) => {
    const spanRef = useRef(null);

    useEffect(() => {
        if (!spanRef.current || !window.lucide) return;
        spanRef.current.innerHTML = '';
        const iEl = document.createElement('i');
        iEl.setAttribute('data-lucide', name || 'circle');
        iEl.className = className;
        spanRef.current.appendChild(iEl);
        try {
            window.lucide.createIcons({ root: spanRef.current });
        } catch (e) {}
    }, [name, className]);

    return (
        <span
            ref={spanRef}
            className="inline-flex items-center justify-center shrink-0 leading-none"
            aria-hidden="true"
        />
    );
});

const Modal = ({
    isOpen,
    onClose,
    title,
    subtitle = '',
    children,
    actions = null,
    maxWidth = 'max-w-lg'
}) => {
    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape' && onClose) onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[99990] bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
            onClick={onClose}
        >
            <div
                className={`w-full ${maxWidth} glass-panel bg-white dark:bg-[#181818] border border-gray-200 dark:border-white/10 shadow-win-modal modal-enter overflow-hidden flex flex-col max-h-[90vh]`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="px-4 py-3.5 border-b border-gray-200/80 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
                    <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-gray-900 dark:text-white truncate">{title}</h3>
                        {subtitle && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">{subtitle}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            window.playSound('cancel');
                            if (onClose) onClose();
                        }}
                        className="p-1.5 text-gray-500 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-white/10 rounded transition-colors"
                        title="Close"
                    >
                        <Icon name="x" className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
                    {children}
                </div>

                {actions && (
                    <div className="px-4 py-3 border-t border-gray-200/80 dark:border-white/10 bg-gray-50/70 dark:bg-white/[0.02] flex items-center justify-end gap-2 shrink-0">
                        {actions}
                    </div>
                )}
            </div>
        </div>
    );
};

const HeroBot = ({ mobileScale = 0.85, desktopScale = 1, initialMood = 'awake' }) => {
    const [mood, setMood] = useState(initialMood);
    const [clicked, setClicked] = useState(false);
    const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
    const botRef = useRef(null);

    useEffect(() => {
        const blinkTimer = setInterval(() => {
            if (mood === 'awake') {
                setMood('blink');
                setTimeout(() => setMood((prev) => (prev === 'blink' ? 'awake' : prev)), 180);
            }
        }, 4200);
        return () => clearInterval(blinkTimer);
    }, [mood]);

    useEffect(() => {
        const handleMove = (e) => {
            if (!botRef.current) return;
            const rect = botRef.current.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const dx = Math.max(-4, Math.min(4, (e.clientX - cx) / 45));
            const dy = Math.max(-3, Math.min(3, (e.clientY - cy) / 45));
            setEyeOffset({ x: dx, y: dy });
        };
        window.addEventListener('mousemove', handleMove, { passive: true });
        return () => window.removeEventListener('mousemove', handleMove);
    }, []);

    const handleBotClick = () => {
        window.playSound('notification');
        setClicked(true);
        const moods = ['happy', 'wink', 'surprised'];
        const pick = moods[Math.floor(Math.random() * moods.length)];
        setMood(pick);
        setTimeout(() => setClicked(false), 650);
        setTimeout(() => setMood('awake'), 1800);
    };

    return (
        <div
            ref={botRef}
            onClick={handleBotClick}
            title="Samira AI Assistant"
            className={`hero-bot-wrap relative select-none cursor-pointer mx-auto ${clicked ? 'is-clicked' : ''} ${mood === 'sleep' ? 'is-sleeping' : ''}`}
            style={{ '--hb-m': mobileScale, '--hb-d': desktopScale }}
        >
            <div className="hero-bot-scaler">
                <div className="sparkle-container">
                    <span className="sparkle" style={{ '--rot': '0deg' }} />
                    <span className="sparkle" style={{ '--rot': '72deg' }} />
                    <span className="sparkle" style={{ '--rot': '144deg' }} />
                    <span className="sparkle" style={{ '--rot': '216deg' }} />
                    <span className="sparkle" style={{ '--rot': '288deg' }} />
                </div>
                <div className="zzz-container">
                    <span className="zzz">z</span>
                    <span className="zzz">Z</span>
                    <span className="zzz">Z</span>
                </div>
                <div className="bot-floater">
                    <div className="bot-body">
                        <div className="bot-ear left" />
                        <div className="bot-ear right" />
                        <div className="bot-head">
                            <div className="bot-screen">
                                <div
                                    className={`bot-face-inner state-${mood}`}
                                    style={{ transform: `translate(${eyeOffset.x}px, ${eyeOffset.y}px)` }}
                                >
                                    <div className="bot-eyes-wrapper">
                                        <div className="bot-eye left" />
                                        <div className="bot-eye right" />
                                        <div className="bot-blush left" />
                                        <div className="bot-blush right" />
                                    </div>
                                    <div className="bot-mouth" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

const TypewriterMessage = ({ content }) => {
    const [displayed, setDisplayed] = useState('');

    useEffect(() => {
        const full = String(content || '');
        if (!full) {
            setDisplayed('');
            return;
        }
        let idx = 0;
        const step = full.length > 350 ? 6 : 3;
        const timer = setInterval(() => {
            idx += step;
            if (idx >= full.length) {
                setDisplayed(full);
                clearInterval(timer);
            } else {
                setDisplayed(full.slice(0, idx));
            }
        }, 16);
        return () => clearInterval(timer);
    }, [content]);

    return <div dangerouslySetInnerHTML={{ __html: formatSafeChatHtml(displayed) }} />;
};

/* ============================================================================
   4. ROLE-BASED LOGIN & PRIVACY VIEW
============================================================================ */
const LoginView = ({
    onLoginSuccess,
    isDarkMode,
    setIsDarkMode,
    privacyMode,
    setPrivacyMode,
    showToast
}) => {
    const [mode, setMode] = useState('login'); // 'login' | 'register'
    const [selectedRole, setSelectedRole] = useState('User');
    const [identifier, setIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [city, setCity] = useState('Faridpur');
    const [showPassword, setShowPassword] = useState(false);
    const [privateSession, setPrivateSession] = useState(false);
    const [loading, setLoading] = useState(false);

    const roleTabs = [
        { id: 'User', label: 'Citizen / User', icon: 'user' },
        { id: 'Vendor', label: 'Vendor / Service', icon: 'store' },
        { id: 'Manager', label: 'Manager', icon: 'briefcase' },
        { id: 'Admin', label: 'Admin', icon: 'shield-check' }
    ];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!identifier.trim() || !password.trim()) {
            window.playSound('error');
            showToast('ইমেইল/মোবাইল এবং পাসওয়ার্ড দিন', 'error');
            return;
        }

        window.playSound('click');
        setLoading(true);

        const actionName = mode === 'login' ? 'login' : 'register';
        const res = await backendApiCall(actionName, {
            email: identifier.trim(),
            phone: identifier.trim(),
            password: password.trim(),
            name: fullName.trim() || identifier.split('@')[0] || 'Member',
            role: selectedRole,
            city
        });

        setLoading(false);

        if (res && (res.status === 'success' || res.success || res.token)) {
            const userPayload = {
                userId: res.userId || res.user?.userId || `USR-${Date.now()}`,
                name: res.name || res.user?.name || fullName.trim() || identifier.split('@')[0],
                email: res.email || res.user?.email || identifier.trim(),
                role: res.role || res.user?.role || selectedRole,
                city: res.city || res.user?.city || city,
                token: res.token || `tok_${Math.random().toString(36).slice(2)}_${Date.now()}`,
                privateSession,
                loginAt: new Date().toISOString()
            };
            window.playSound('success');
            onLoginSuccess(userPayload, privateSession);
            return;
        }

        // Offline / First-Time Local Fallback for Instant Access if Backend Unreachable
        if (res && res.status === 'offline_fallback') {
            const offlineUser = {
                userId: `LOCAL-${Date.now()}`,
                name: fullName.trim() || identifier.split('@')[0] || 'Workspace User',
                email: identifier.trim(),
                role: selectedRole,
                city,
                token: `local_tok_${Date.now()}`,
                privateSession,
                isOfflineMode: true,
                loginAt: new Date().toISOString()
            };
            window.playSound('success');
            showToast('অফলাইন সেশনে লগইন সম্পন্ন হয়েছে', 'info');
            onLoginSuccess(offlineUser, privateSession);
            return;
        }

        window.playSound('error');
        showToast(res?.message || 'লগইন তথ্য সঠিক নয়, আবার চেষ্টা করুন', 'error');
    };

    return (
        <div className="min-h-screen w-full flex flex-col justify-between bg-[#f8fafc] dark:bg-[#0f0f0f] text-gray-800 dark:text-gray-200 px-3 sm:px-6 py-4">
            {/* Top Privacy & Theme Bar */}
            <header className="w-full max-w-5xl mx-auto flex items-center justify-between gap-2 py-1">
                <div className="flex items-center gap-2.5">
                    <img
                        src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgfKRu6gbAKqQoIlMxINP7mnBcaoVrBuzacyV4NQsp_YvhKqCBYPJ2ixy7Im9qovlwVDE77rW3P-akLkVXOTlWY6tEThwQJILDDAN_1dCx_mDu92WSgtvX9sQMBMDi_-rqZIEMQVJUypFmG66rXmmJ0lkTD1ECNpKiixXTWyouqFAApTI2WiMtN8_GzJgPB/s16000-rw/Faridpur%20It%20Institute%20Red%20Logo%20Icon%20webp.webp"
                        alt="Logo"
                        className="w-8 h-8 object-contain"
                    />
                    <div>
                        <span className="font-bold text-sm text-gray-900 dark:text-white block leading-tight">
                            {APP_CONFIG.brandName}
                        </span>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">
                            {APP_CONFIG.platformTagline}
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            window.playSound('click');
                            setPrivacyMode(!privacyMode);
                        }}
                        className={`px-2.5 py-1.5 text-xs font-semibold border flex items-center gap-1.5 transition-colors win-button ${
                            privacyMode
                                ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                                : 'bg-white dark:bg-[#181818] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300'
                        }`}
                        title="Toggle Screen Privacy Masking"
                    >
                        <Icon name={privacyMode ? 'eye-off' : 'eye'} className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{privacyMode ? 'Privacy ON' : 'Privacy OFF'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            window.playSound('click');
                            setIsDarkMode(!isDarkMode);
                        }}
                        className="p-2 bg-white dark:bg-[#181818] border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 win-button"
                        title="Toggle Theme"
                    >
                        <Icon name={isDarkMode ? 'sun' : 'moon'} className="w-4 h-4" />
                    </button>
                </div>
            </header>

            {/* Main Role-Based Login Card */}
            <main className="w-full max-w-md mx-auto my-auto py-6">
                <div className="glass-panel p-5 sm:p-7 border border-gray-200/80 dark:border-white/10">
                    <div className="text-center mb-5">
                        <HeroBot mobileScale={0.78} desktopScale={0.88} initialMood="awake" />
                        <h1 className="text-lg font-bold text-gray-900 dark:text-white mt-2">
                            {mode === 'login' ? 'Role-Based Secure Login' : 'Create New Account'}
                        </h1>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            আপনার রোল নির্বাচন করুন এবং নিরাপদ সেশনে প্রবেশ করুন
                        </p>
                    </div>

                    {/* Role Selector Grid */}
                    <div className="mb-4">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
                            Select Access Role
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                            {roleTabs.map((r) => {
                                const active = selectedRole === r.id;
                                return (
                                    <button
                                        key={r.id}
                                        type="button"
                                        onClick={() => {
                                            window.playSound('click');
                                            setSelectedRole(r.id);
                                        }}
                                        className={`px-2.5 py-2 text-xs font-semibold border flex items-center gap-2 transition-colors text-left ${
                                            active
                                                ? 'bg-[#005fb8] text-white border-[#005fb8]'
                                                : 'bg-gray-50 dark:bg-white/[0.03] text-gray-700 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:border-[#005fb8]/50'
                                        }`}
                                    >
                                        <Icon name={r.icon} className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{r.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Login / Register Mode Switch */}
                    <div className="grid grid-cols-2 p-1 bg-gray-100 dark:bg-white/[0.04] mb-4">
                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setMode('login');
                            }}
                            className={`py-1.5 text-xs font-bold transition-colors ${
                                mode === 'login'
                                    ? 'bg-white dark:bg-[#262626] text-gray-900 dark:text-white'
                                    : 'text-gray-500 dark:text-gray-400'
                            }`}
                        >
                            Sign In
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setMode('register');
                            }}
                            className={`py-1.5 text-xs font-bold transition-colors ${
                                mode === 'register'
                                    ? 'bg-white dark:bg-[#262626] text-gray-900 dark:text-white'
                                    : 'text-gray-500 dark:text-gray-400'
                            }`}
                        >
                            Register
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-3.5">
                        {mode === 'register' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                        Full Name
                                    </label>
                                    <input
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="আপনার নাম"
                                        className="w-full input-style px-3 py-2 text-sm"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                        City / District
                                    </label>
                                    <select
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        className="w-full input-style px-3 py-2 text-sm"
                                    >
                                        {BD_CITIES.map((c) => (
                                            <option key={c} value={c}>{c}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Email or Mobile Number
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={identifier}
                                    onChange={(e) => setIdentifier(e.target.value)}
                                    placeholder="example@gmail.com বা 017XXXXXXXX"
                                    className="w-full input-style px-3 py-2 text-sm"
                                    autoComplete="username"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Password
                            </label>
                            <div className="relative flex items-center">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full input-style px-3 py-2 pr-10 text-sm"
                                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 p-1"
                                    title={showPassword ? 'Hide Password' : 'Show Password'}
                                >
                                    <Icon name={showPassword ? 'eye-off' : 'eye'} className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Login Privacy Controls */}
                        <div className="p-2.5 bg-gray-50 dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/10 space-y-2">
                            <label className="flex items-center justify-between gap-2 cursor-pointer text-xs">
                                <span className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
                                    <Icon name="shield" className="w-3.5 h-3.5 text-[#005fb8] dark:text-[#60cdff]" />
                                    Private Session (ট্যাব বন্ধ করলে অটো লগআউট)
                                </span>
                                <input
                                    type="checkbox"
                                    checked={privateSession}
                                    onChange={(e) => setPrivateSession(e.target.checked)}
                                    className="w-4 h-4 accent-[#005fb8]"
                                />
                            </label>

                            <label className="flex items-center justify-between gap-2 cursor-pointer text-xs">
                                <span className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
                                    <Icon name="eye-off" className="w-3.5 h-3.5 text-amber-500" />
                                    Stealth Masking (স্ক্রিনে সংবেদনশীল তথ্য লুকান)
                                </span>
                                <input
                                    type="checkbox"
                                    checked={privacyMode}
                                    onChange={(e) => setPrivacyMode(e.target.checked)}
                                    className="w-4 h-4 accent-[#005fb8]"
                                />
                            </label>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2.5 px-4 bg-[#005fb8] hover:bg-[#005fb8]/90 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors win-button"
                        >
                            {loading ? (
                                <>
                                    <Icon name="loader-2" className="w-4 h-4 animate-spin" />
                                    <span>Verifying Access...</span>
                                </>
                            ) : (
                                <>
                                    <Icon name="lock" className="w-4 h-4" />
                                    <span>
                                        {mode === 'login'
                                            ? `Login as ${ROLES_CONFIG[selectedRole]?.label || selectedRole}`
                                            : `Register as ${ROLES_CONFIG[selectedRole]?.label || selectedRole}`}
                                    </span>
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </main>

            <div className="h-2" />
        </div>
    );
};

/* ============================================================================
   5. SMART NOTES VIEW (Create, Pin, Filter, Search, Copy & Move to Trash)
============================================================================ */
const NOTE_CATEGORIES = [
    'All',
    'General',
    'Business & Vendor',
    'City Services',
    'Personal',
    'Important'
];

const NOTE_COLORS = [
    { id: 'default', label: 'Clean', border: 'border-gray-200 dark:border-white/10', dot: 'bg-gray-400' },
    { id: 'amber', label: 'Gold', border: 'border-amber-400/60 dark:border-amber-400/40', dot: 'bg-amber-400' },
    { id: 'blue', label: 'Blue', border: 'border-blue-400/60 dark:border-blue-400/40', dot: 'bg-blue-500' },
    { id: 'emerald', label: 'Green', border: 'border-emerald-400/60 dark:border-emerald-400/40', dot: 'bg-emerald-500' },
    { id: 'rose', label: 'Rose', border: 'border-rose-400/60 dark:border-rose-400/40', dot: 'bg-rose-500' }
];

const SmartNotesView = ({
    notes,
    onSaveNote,
    onTogglePin,
    onMoveToTrash,
    auth,
    showToast
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('All');
    const [editorOpen, setEditorOpen] = useState(false);
    const [editingNote, setEditingNote] = useState(null);
    const [form, setForm] = useState({
        title: '',
        content: '',
        category: 'General',
        color: 'default',
        pinned: false
    });

    const openNewModal = () => {
        window.playSound('click');
        setEditingNote(null);
        setForm({
            title: '',
            content: '',
            category: activeCategory === 'All' ? 'General' : activeCategory,
            color: 'default',
            pinned: false
        });
        setEditorOpen(true);
    };

    const openEditModal = (note) => {
        window.playSound('click');
        setEditingNote(note);
        setForm({
            title: note.title || '',
            content: note.content || '',
            category: note.category || 'General',
            color: note.color || 'default',
            pinned: !!note.pinned
        });
        setEditorOpen(true);
    };

    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (!form.title.trim() && !form.content.trim()) {
            window.playSound('error');
            showToast('নোটের শিরোনাম বা বিবরণ লিখুন', 'error');
            return;
        }

        const now = new Date().toISOString();
        const payload = {
            id: editingNote ? editingNote.id : `NOTE-${Date.now()}`,
            title: form.title.trim() || 'Untitled Note',
            content: form.content.trim(),
            category: form.category || 'General',
            color: form.color || 'default',
            pinned: !!form.pinned,
            createdAt: editingNote ? editingNote.createdAt : now,
            updatedAt: now,
            authorId: auth?.userId || 'local',
            authorName: auth?.name || 'User',
            authorRole: auth?.role || 'User'
        };

        onSaveNote(payload, !!editingNote);
        setEditorOpen(false);
        setEditingNote(null);
    };

    const filteredNotes = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return [...notes]
            .filter((n) => {
                if (activeCategory !== 'All' && n.category !== activeCategory) return false;
                if (!q) return true;
                return (
                    (n.title || '').toLowerCase().includes(q) ||
                    (n.content || '').toLowerCase().includes(q) ||
                    (n.category || '').toLowerCase().includes(q)
                );
            })
            .sort((a, b) => {
                if (a.pinned && !b.pinned) return -1;
                if (!a.pinned && b.pinned) return 1;
                return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
            });
    }, [notes, activeCategory, searchQuery]);

    const getColorStyle = (colorId) => {
        const found = NOTE_COLORS.find((c) => c.id === colorId);
        return found ? found.border : NOTE_COLORS[0].border;
    };

    return (
        <div className="space-y-4">
            {/* Header & Primary Action */}
            <div className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                            Smart Notes
                        </h2>
                        <span className="px-2 py-0.5 text-[11px] font-bold bg-[#005fb8]/10 text-[#005fb8] dark:bg-[#60cdff]/15 dark:text-[#60cdff] font-numbers">
                            {notes.length}
                        </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        জরুরি নোট, ভেন্ডর তথ্য ও ডেইলি টাস্ক সংরক্ষণ করুন — ডিলিট করলে ৩০ দিন Trash Bin-এ থাকবে
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openNewModal}
                    className="px-4 py-2 bg-[#005fb8] hover:bg-[#005fb8]/90 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 win-button shrink-0"
                >
                    <Icon name="plus" className="w-4 h-4" />
                    <span>New Note</span>
                </button>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="glass-panel p-3 sm:p-4 space-y-3">
                <div className="relative flex items-center">
                    <span className="absolute left-3 text-gray-400 pointer-events-none">
                        <Icon name="search" className="w-4 h-4" />
                    </span>
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="নোটের শিরোনাম বা লেখা দিয়ে খুঁজুন..."
                        className="w-full input-style pl-9 pr-8 py-2 text-sm"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="absolute right-2.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                        >
                            <Icon name="x" className="w-4 h-4" />
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                    {NOTE_CATEGORIES.map((cat) => {
                        const active = activeCategory === cat;
                        return (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => {
                                    window.playSound('click');
                                    setActiveCategory(cat);
                                }}
                                className={`px-3 py-1 text-xs font-semibold border transition-colors shrink-0 ${
                                    active
                                        ? 'bg-[#005fb8] text-white border-[#005fb8]'
                                        : 'bg-gray-50 dark:bg-white/[0.03] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10 hover:border-[#005fb8]/40'
                                }`}
                            >
                                {cat}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Notes Grid */}
            {filteredNotes.length === 0 ? (
                <div className="glass-panel p-10 text-center space-y-2">
                    <div className="w-10 h-10 mx-auto bg-gray-100 dark:bg-white/[0.05] flex items-center justify-center text-gray-400">
                        <Icon name="file-text" className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                        কোনো নোট পাওয়া যায়নি
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        নতুন নোট তৈরি করতে উপরের &ldquo;New Note&rdquo; বাটনে ক্লিক করুন
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredNotes.map((note) => (
                        <div
                            key={note.id}
                            className={`glass-panel p-4 border-l-4 ${getColorStyle(note.color)} flex flex-col justify-between gap-3 transition-colors`}
                        >
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300">
                                        {note.category || 'General'}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => onTogglePin(note.id)}
                                        className={`p-1 transition-colors ${
                                            note.pinned
                                                ? 'text-amber-500'
                                                : 'text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
                                        }`}
                                        title={note.pinned ? 'Unpin Note' : 'Pin Note'}
                                    >
                                        <Icon name="pin" className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <h3
                                    onClick={() => openEditModal(note)}
                                    className="font-bold text-sm text-gray-900 dark:text-white cursor-pointer hover:text-[#005fb8] dark:hover:text-[#60cdff] line-clamp-1"
                                >
                                    {note.title}
                                </h3>

                                <p
                                    onClick={() => openEditModal(note)}
                                    className="text-xs text-gray-600 dark:text-gray-300 whitespace-pre-line line-clamp-4 cursor-pointer leading-relaxed"
                                >
                                    {note.content || '—'}
                                </p>
                            </div>

                            <div className="pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2">
                                <span className="text-[10px] text-gray-400 font-numbers">
                                    {moment(note.updatedAt || note.createdAt).format('DD MMM, hh:mm A')}
                                </span>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            copyTextToClipboard(
                                                `${note.title}\n\n${note.content}`,
                                                showToast
                                            )
                                        }
                                        className="p-1.5 text-gray-500 hover:text-[#005fb8] dark:hover:text-[#60cdff] hover:bg-gray-100 dark:hover:bg-white/5"
                                        title="Copy Note"
                                    >
                                        <Icon name="copy" className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => openEditModal(note)}
                                        className="p-1.5 text-gray-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-gray-100 dark:hover:bg-white/5"
                                        title="Edit Note"
                                    >
                                        <Icon name="edit-3" className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onMoveToTrash(note)}
                                        className="p-1.5 text-gray-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                                        title="Move to Trash Bin"
                                    >
                                        <Icon name="trash-2" className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create / Edit Note Modal */}
            <Modal
                isOpen={editorOpen}
                onClose={() => setEditorOpen(false)}
                title={editingNote ? 'Edit Smart Note' : 'Create Smart Note'}
                subtitle="সংরক্ষিত নোট নিরাপদে সিঙ্ক হবে"
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => setEditorOpen(false)}
                            className="px-3.5 py-2 bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 text-xs font-bold win-button"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="smart-note-form"
                            className="px-4 py-2 bg-[#005fb8] hover:bg-[#005fb8]/90 text-white text-xs font-bold flex items-center gap-1.5 win-button"
                        >
                            <Icon name="save" className="w-3.5 h-3.5" />
                            <span>{editingNote ? 'Update Note' : 'Save Note'}</span>
                        </button>
                    </>
                }
            >
                <form id="smart-note-form" onSubmit={handleFormSubmit} className="space-y-3.5">
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                            Title
                        </label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder="নোটের শিরোনাম লিখুন..."
                            className="w-full input-style px-3 py-2 text-sm"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Category
                            </label>
                            <select
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                className="w-full input-style px-3 py-2 text-sm"
                            >
                                {NOTE_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Accent Tag
                            </label>
                            <div className="flex items-center gap-2 h-[38px]">
                                {NOTE_COLORS.map((col) => (
                                    <button
                                        key={col.id}
                                        type="button"
                                        onClick={() => setForm({ ...form, color: col.id })}
                                        className={`w-6 h-6 flex items-center justify-center border ${
                                            form.color === col.id
                                                ? 'border-gray-900 dark:border-white scale-110'
                                                : 'border-transparent opacity-70'
                                        }`}
                                        title={col.label}
                                    >
                                        <span className={`w-4 h-4 ${col.dot}`} />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                            Content
                        </label>
                        <textarea
                            rows="6"
                            value={form.content}
                            onChange={(e) => setForm({ ...form, content: e.target.value })}
                            placeholder="বিস্তারিত নোট লিখুন..."
                            className="w-full input-style px-3 py-2 text-sm resize-y"
                            required
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={form.pinned}
                            onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                            className="w-4 h-4 accent-[#005fb8]"
                        />
                        <span>নোটটি উপরে পিন (Pin) করে রাখুন</span>
                    </label>
                </form>
            </Modal>
        </div>
    );
};

/* ============================================================================
   6. TRASH BIN VIEW (30-Day Retention, Restore & Role-Based Permanent Delete)
============================================================================ */
const TrashBinView = ({
    trash,
    onRestoreItem,
    onPermanentDelete,
    onEmptyTrash,
    auth
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);

    const rolePerm = ROLES_CONFIG[auth?.role] || ROLES_CONFIG.User;
    const canEmpty = !!rolePerm.canEmptyTrash;

    const getDaysLeft = (deletedAt) => {
        if (!deletedAt) return APP_CONFIG.trashRetentionDays;
        const diff = moment().diff(moment(deletedAt), 'days');
        return Math.max(0, APP_CONFIG.trashRetentionDays - diff);
    };

    const filteredTrash = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return [...trash]
            .filter((item) => {
                if (!q) return true;
                return (
                    (item.title || '').toLowerCase().includes(q) ||
                    (item.content || '').toLowerCase().includes(q)
                );
            })
            .sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt));
    }, [trash, searchQuery]);

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                            Trash Bin
                        </h2>
                        <span className="px-2 py-0.5 text-[11px] font-bold bg-red-500/10 text-red-600 dark:text-red-400 font-numbers">
                            {trash.length}
                        </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        ডিলিট করা নোটগুলো ৩০ দিন পর্যন্ত এখানে জমা থাকে এবং যেকোনো সময় Restore করা যায়
                    </p>
                </div>

                {trash.length > 0 && (
                    canEmpty ? (
                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setConfirmEmptyOpen(true);
                            }}
                            className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 win-button shrink-0"
                        >
                            <Icon name="trash-2" className="w-3.5 h-3.5" />
                            <span>Empty Trash</span>
                        </button>
                    ) : (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1.5 border border-amber-500/20">
                            Bulk Empty শুধুমাত্র Admin/Manager রোলের জন্য
                        </span>
                    )
                )}
            </div>

            {/* Search */}
            {trash.length > 0 && (
                <div className="glass-panel p-3">
                    <div className="relative flex items-center">
                        <span className="absolute left-3 text-gray-400 pointer-events-none">
                            <Icon name="search" className="w-4 h-4" />
                        </span>
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Trash Bin-এ খুঁজুন..."
                            className="w-full input-style pl-9 pr-3 py-2 text-sm"
                        />
                    </div>
                </div>
            )}

            {/* Trash Items */}
            {filteredTrash.length === 0 ? (
                <div className="glass-panel p-10 text-center space-y-2">
                    <div className="w-10 h-10 mx-auto bg-gray-100 dark:bg-white/[0.05] flex items-center justify-center text-gray-400">
                        <Icon name="trash-2" className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-bold text-gray-800 dark:text-gray-200">
                        Trash Bin একদম খালি
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        ডিলিট করা নোটগুলো রিকভারির জন্য এখানে সংরক্ষিত থাকবে
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredTrash.map((item) => {
                        const daysLeft = getDaysLeft(item.deletedAt);
                        return (
                            <div
                                key={item.id}
                                className="glass-panel p-4 border-l-4 border-red-400/60 flex flex-col justify-between gap-3"
                            >
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="px-2 py-0.5 text-[10px] font-bold bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-300">
                                            {item.category || 'General'}
                                        </span>
                                        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 font-numbers">
                                            {daysLeft} দিন বাকি
                                        </span>
                                    </div>

                                    <h3 className="font-bold text-sm text-gray-900 dark:text-white line-clamp-1">
                                        {item.title}
                                    </h3>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-3 whitespace-pre-line">
                                        {item.content || '—'}
                                    </p>
                                </div>

                                <div className="pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2">
                                    <span className="text-[10px] text-gray-400 font-numbers">
                                        Deleted {moment(item.deletedAt).fromNow()}
                                    </span>

                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => onRestoreItem(item)}
                                            className="px-2.5 py-1 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white text-xs font-bold flex items-center gap-1 transition-colors"
                                            title="Restore to Notes"
                                        >
                                            <Icon name="rotate-ccw" className="w-3 h-3" />
                                            <span>Restore</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => onPermanentDelete(item.id)}
                                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10"
                                            title="Delete Permanently"
                                        >
                                            <Icon name="x-circle" className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Empty Trash Confirmation Modal */}
            <Modal
                isOpen={confirmEmptyOpen}
                onClose={() => setConfirmEmptyOpen(false)}
                title="Empty Trash Bin?"
                subtitle="এই কাজটি করলে Trash-এর সব নোট স্থায়ীভাবে মুছে যাবে"
                maxWidth="max-w-sm"
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => setConfirmEmptyOpen(false)}
                            className="px-3.5 py-2 bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 text-xs font-bold win-button"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setConfirmEmptyOpen(false);
                                onEmptyTrash();
                            }}
                            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold win-button"
                        >
                            Yes, Delete All
                        </button>
                    </>
                }
            >
                <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                    আপনি কি নিশ্চিতভাবে Trash Bin-এর মোট <strong>{trash.length}টি</strong> আইটেম স্থায়ীভাবে ডিলিট করতে চান? ডিলিট করার পর এগুলো আর ফিরিয়ে আনা যাবে না।
                </p>
            </Modal>
        </div>
    );
};

/* ============================================================================
   7. SETTINGS VIEW (Role Info, Login Privacy, Security, Theme & Backup)
============================================================================ */
const SettingsView = ({
    auth,
    setAuth,
    isDarkMode,
    setIsDarkMode,
    privacyMode,
    setPrivacyMode,
    soundEnabled,
    setSoundEnabled,
    autoLockMinutes,
    setAutoLockMinutes,
    onLockNow,
    notes,
    trash,
    showToast
}) => {
    const [profileName, setProfileName] = useState(auth?.name || '');
    const [profileCity, setProfileCity] = useState(auth?.city || 'Faridpur');
    const [passForm, setPassForm] = useState({ current: '', next: '', confirm: '' });
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPass, setSavingPass] = useState(false);

    const roleMeta = ROLES_CONFIG[auth?.role] || ROLES_CONFIG.User;

    const handleProfileSave = async (e) => {
        e.preventDefault();
        if (!profileName.trim()) return;
        window.playSound('click');
        setSavingProfile(true);

        const updatedAuth = {
            ...auth,
            name: profileName.trim(),
            city: profileCity
        };

        await backendApiCall('update_profile', {
            name: updatedAuth.name,
            city: updatedAuth.city
        }, auth);

        setAuth(updatedAuth);
        setSavingProfile(false);
        window.playSound('success');
        showToast('প্রোফাইল তথ্য আপডেট হয়েছে', 'success');
    };

    const handlePasswordUpdate = async (e) => {
        e.preventDefault();
        if (passForm.next.length < 4) {
            window.playSound('error');
            showToast('নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে', 'error');
            return;
        }
        if (passForm.next !== passForm.confirm) {
            window.playSound('error');
            showToast('নতুন পাসওয়ার্ড দুটি মিলছে না', 'error');
            return;
        }

        window.playSound('click');
        setSavingPass(true);
        const res = await backendApiCall('change_password', {
            currentPassword: passForm.current,
            newPassword: passForm.next
        }, auth);
        setSavingPass(false);

        if (res && res.status === 'error') {
            window.playSound('error');
            showToast(res.message || 'বর্তমান পাসওয়ার্ড সঠিক নয়', 'error');
            return;
        }

        setPassForm({ current: '', next: '', confirm: '' });
        window.playSound('success');
        showToast('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে', 'success');
    };

    const handleExportBackup = () => {
        window.playSound('click');
        const exportObj = {
            exportedAt: new Date().toISOString(),
            account: {
                userId: auth?.userId,
                name: auth?.name,
                role: auth?.role,
                city: auth?.city
            },
            notes,
            trash
        };
        const blob = new Blob([JSON.stringify(exportObj, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `faridpurit_backup_${moment().format('YYYY-MM-DD')}.json`;
        a.click();
        URL.revokeObjectURL(url);
        window.playSound('success');
        showToast('ব্যাকআপ ফাইল ডাউনলোড হয়েছে', 'success');
    };

    return (
        <div className="space-y-4 max-w-4xl">
            {/* Role & Account Identity Banner */}
            <div className="glass-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white">
                            {auth?.name || 'Workspace Member'}
                        </h2>
                        <span className={`px-2 py-0.5 text-[11px] font-bold border ${roleMeta.badgeColor}`}>
                            {roleMeta.label}
                        </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 font-mono-code">
                        {auth?.email} • ID: {auth?.userId}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                        {roleMeta.permissions.map((perm) => (
                            <span
                                key={perm}
                                className="px-2 py-0.5 text-[10px] font-semibold bg-gray-100 dark:bg-white/[0.05] text-gray-600 dark:text-gray-300"
                            >
                                ✓ {perm}
                            </span>
                        ))}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={onLockNow}
                    className="px-3.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center justify-center gap-1.5 win-button shrink-0"
                >
                    <Icon name="lock" className="w-3.5 h-3.5" />
                    <span>Lock Screen Now</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Login Privacy & Interface Settings */}
                <div className="glass-panel p-4 sm:p-5 space-y-4">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-2.5">
                        <Icon name="shield" className="w-4 h-4 text-[#005fb8] dark:text-[#60cdff]" />
                        <span>Login Privacy &amp; Preferences</span>
                    </h3>

                    <div className="space-y-3">
                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <div>
                                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                                    Stealth Privacy Masking (000)
                                </span>
                                <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                    পাবলিক জায়গায় নাম্বার ও সংবেদনশীল ডেটা লুকিয়ে রাখুন
                                </span>
                            </div>
                            <input
                                type="checkbox"
                                checked={privacyMode}
                                onChange={(e) => {
                                    window.playSound('click');
                                    setPrivacyMode(e.target.checked);
                                }}
                                className="w-4 h-4 accent-[#005fb8]"
                            />
                        </label>

                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <div>
                                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                                    Dark Mode Theme
                                </span>
                                <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                    চোখের আরামের জন্য ডার্ক ইন্টারফেস ব্যবহার করুন
                                </span>
                            </div>
                            <input
                                type="checkbox"
                                checked={isDarkMode}
                                onChange={(e) => {
                                    window.playSound('click');
                                    setIsDarkMode(e.target.checked);
                                }}
                                className="w-4 h-4 accent-[#005fb8]"
                            />
                        </label>

                        <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <div>
                                <span className="text-xs font-bold text-gray-800 dark:text-gray-200 block">
                                    UI Interaction Sounds
                                </span>
                                <span className="text-[11px] text-gray-500 dark:text-gray-400">
                                    ক্লিক ও নোটিফিকেশন সাউন্ড চালু বা বন্ধ রাখুন
                                </span>
                            </div>
                            <input
                                type="checkbox"
                                checked={soundEnabled}
                                onChange={(e) => {
                                    setSoundEnabled(e.target.checked);
                                }}
                                className="w-4 h-4 accent-[#005fb8]"
                            />
                        </label>

                        <div className="pt-1">
                            <label className="block text-xs font-bold text-gray-800 dark:text-gray-200 mb-1">
                                Auto-Lock Inactivity Timer
                            </label>
                            <select
                                value={autoLockMinutes}
                                onChange={(e) => setAutoLockMinutes(Number(e.target.value))}
                                className="w-full input-style px-3 py-2 text-xs"
                            >
                                <option value={0}>Disabled (অফ)</option>
                                <option value={5}>After 5 Minutes</option>
                                <option value={15}>After 15 Minutes</option>
                                <option value={30}>After 30 Minutes</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Profile Settings */}
                <div className="glass-panel p-4 sm:p-5 space-y-4">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-2.5">
                        <Icon name="user-check" className="w-4 h-4 text-[#005fb8] dark:text-[#60cdff]" />
                        <span>Profile &amp; City Location</span>
                    </h3>

                    <form onSubmit={handleProfileSave} className="space-y-3">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Display Name
                            </label>
                            <input
                                type="text"
                                value={profileName}
                                onChange={(e) => setProfileName(e.target.value)}
                                className="w-full input-style px-3 py-2 text-sm"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Default City
                            </label>
                            <select
                                value={profileCity}
                                onChange={(e) => setProfileCity(e.target.value)}
                                className="w-full input-style px-3 py-2 text-sm"
                            >
                                {BD_CITIES.map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </div>

                        <div className="pt-1 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={handleExportBackup}
                                className="px-3 py-2 bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 text-xs font-bold flex items-center gap-1.5 win-button"
                            >
                                <Icon name="download" className="w-3.5 h-3.5" />
                                <span>Backup JSON</span>
                            </button>

                            <button
                                type="submit"
                                disabled={savingProfile}
                                className="px-4 py-2 bg-[#005fb8] hover:bg-[#005fb8]/90 text-white text-xs font-bold flex items-center gap-1.5 win-button"
                            >
                                <Icon name="save" className="w-3.5 h-3.5" />
                                <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Password Security Card */}
            <div className="glass-panel p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2 border-b border-gray-100 dark:border-white/5 pb-2.5">
                    <Icon name="key-round" className="w-4 h-4 text-amber-500" />
                    <span>Change Account Password</span>
                </h3>

                <form onSubmit={handlePasswordUpdate} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                            Current Password
                        </label>
                        <input
                            type="password"
                            value={passForm.current}
                            onChange={(e) => setPassForm({ ...passForm, current: e.target.value })}
                            placeholder="••••••••"
                            className="w-full input-style px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                            New Password
                        </label>
                        <input
                            type="password"
                            value={passForm.next}
                            onChange={(e) => setPassForm({ ...passForm, next: e.target.value })}
                            placeholder="••••••••"
                            className="w-full input-style px-3 py-2 text-sm"
                            required
                        />
                    </div>
                    <div className="flex gap-2">
                        <div className="flex-1">
                            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                Confirm Password
                            </label>
                            <input
                                type="password"
                                value={passForm.confirm}
                                onChange={(e) => setPassForm({ ...passForm, confirm: e.target.value })}
                                placeholder="••••••••"
                                className="w-full input-style px-3 py-2 text-sm"
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={savingPass}
                            className="px-4 py-2 bg-[#005fb8] hover:bg-[#005fb8]/90 text-white text-xs font-bold win-button shrink-0 self-end h-[38px]"
                        >
                            {savingPass ? '...' : 'Update'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

/* ============================================================================
   8. MAIN APPLICATION SHELL (Workspace + Role-Based Auth + Samira AI Chat)
============================================================================ */
const App = () => {
    // 1. Auth State (Supports both Persistent LocalStorage & Private SessionStorage)
    const [auth, setAuthState] = useState(() => {
        try {
            const sess = sessionStorage.getItem(APP_CONFIG.storageKeys.auth);
            if (sess) return JSON.parse(sess);
            const loc = localStorage.getItem(APP_CONFIG.storageKeys.auth);
            if (loc) return JSON.parse(loc);
        } catch (e) {}
        return null;
    });

    const setAuth = useCallback((nextAuth, isPrivate = null) => {
        setAuthState(nextAuth);
        try {
            if (!nextAuth) {
                sessionStorage.removeItem(APP_CONFIG.storageKeys.auth);
                localStorage.removeItem(APP_CONFIG.storageKeys.auth);
                return;
            }
            const usePrivate = isPrivate !== null ? isPrivate : !!nextAuth.privateSession;
            if (usePrivate) {
                sessionStorage.setItem(APP_CONFIG.storageKeys.auth, JSON.stringify(nextAuth));
                localStorage.removeItem(APP_CONFIG.storageKeys.auth);
            } else {
                localStorage.setItem(APP_CONFIG.storageKeys.auth, JSON.stringify(nextAuth));
                sessionStorage.removeItem(APP_CONFIG.storageKeys.auth);
            }
        } catch (e) {}
    }, []);

    // 2. Settings & Privacy States
    const [savedPrefs] = useState(() => {
        try {
            const raw = localStorage.getItem(APP_CONFIG.storageKeys.settings);
            return raw ? JSON.parse(raw) : {};
        } catch (e) {
            return {};
        }
    });

    const [isDarkMode, setIsDarkMode] = useState(() => {
        try {
            const t = localStorage.getItem('theme');
            if (t === 'dark') return true;
            if (t === 'light') return false;
        } catch (e) {}
        const hr = new Date().getHours();
        return hr >= 18 || hr < 6;
    });

    const [privacyMode, setPrivacyMode] = useState(!!savedPrefs.privacyMode);
    const [soundEnabled, setSoundEnabled] = useState(savedPrefs.soundEnabled !== false);
    const [autoLockMinutes, setAutoLockMinutes] = useState(Number(savedPrefs.autoLockMinutes || 0));
    const [isLocked, setIsLocked] = useState(false);
    const [unlockInput, setUnlockInput] = useState('');

    // 3. Core Workspace Navigation & Data States
    const [currentRoute, setCurrentRoute] = useState('notes'); // 'notes' | 'trash' | 'settings'
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    const [notes, setNotes] = useState(() => {
        try {
            const raw = localStorage.getItem(APP_CONFIG.storageKeys.notes);
            return raw ? JSON.parse(raw) : [];
        } catch (e) {
            return [];
        }
    });

    const [trash, setTrash] = useState(() => {
        try {
            const raw = localStorage.getItem(APP_CONFIG.storageKeys.trash);
            const list = raw ? JSON.parse(raw) : [];
            // Auto-purge items older than 30 days
            return list.filter(
                (item) =>
                    !item.deletedAt ||
                    moment().diff(moment(item.deletedAt), 'days') < APP_CONFIG.trashRetentionDays
            );
        } catch (e) {
            return [];
        }
    });

    // 4. Toast Notification State
    const [toasts, setToasts] = useState([]);
    const showToast = useCallback((message, type = 'info') => {
        const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 3200);
    }, []);

    // 5. Samira AI Chat States
    const [showAIChat, setShowAIChat] = useState(false);
    const [isChatFullscreen, setIsChatFullscreen] = useState(false);
    const [chatPos, setChatPos] = useState({ x: 0, y: 0 });
    const [isDraggingChat, setIsDraggingChat] = useState(false);
    const dragOffsetRef = useRef({ x: 0, y: 0 });

    const [aiMessages, setAiMessages] = useState(() => {
        try {
            const raw = localStorage.getItem(APP_CONFIG.storageKeys.chat);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (e) {}
        return [
            {
                role: 'model',
                content:
                    'আসসালামু আলাইকুম! আমি সামিরা। আপনার নোট, সিকিউরিটি সেটিংস অথবা যেকোনো তথ্যে কীভাবে সাহায্য করতে পারি?',
                time: new Date().toISOString(),
                status: 'seen'
            }
        ];
    });
    const [aiInput, setAiInput] = useState('');
    const [aiLoading, setAiLoading] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [samiraPopup, setSamiraPopup] = useState({ show: false, text: '' });
    const chatEndRef = useRef(null);

    // Dismiss Quran Preloader immediately once React mounts
    useEffect(() => {
        if (typeof window.hideQuranPreloader === 'function') {
            window.hideQuranPreloader();
        }
    }, []);

    // Apply Dark Mode class
    useEffect(() => {
        document.documentElement.classList.toggle('dark', isDarkMode);
        try {
            localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
        } catch (e) {}
    }, [isDarkMode]);

    // Apply Stealth Privacy Mode class
    useEffect(() => {
        document.body.classList.toggle('privacy-mode', privacyMode);
    }, [privacyMode]);

    // Persist Preferences
    useEffect(() => {
        try {
            localStorage.setItem(
                APP_CONFIG.storageKeys.settings,
                JSON.stringify({ privacyMode, soundEnabled, autoLockMinutes })
            );
        } catch (e) {}
    }, [privacyMode, soundEnabled, autoLockMinutes]);

    // Persist Notes & Trash
    useEffect(() => {
        try {
            localStorage.setItem(APP_CONFIG.storageKeys.notes, JSON.stringify(notes));
        } catch (e) {}
    }, [notes]);

    useEffect(() => {
        try {
            localStorage.setItem(APP_CONFIG.storageKeys.trash, JSON.stringify(trash));
        } catch (e) {}
    }, [trash]);

    // Persist Chat History
    useEffect(() => {
        try {
            localStorage.setItem(APP_CONFIG.storageKeys.chat, JSON.stringify(aiMessages.slice(-40)));
        } catch (e) {}
        if (showAIChat && chatEndRef.current) {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [aiMessages, showAIChat]);

    // Auto-Lock Inactivity Monitor
    useEffect(() => {
        if (!auth || !autoLockMinutes || autoLockMinutes <= 0 || isLocked) return;
        let idleTimer = null;
        const resetTimer = () => {
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(() => {
                setIsLocked(true);
            }, autoLockMinutes * 60 * 1000);
        };
        const events = ['mousemove', 'keydown', 'touchstart', 'click'];
        events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
        resetTimer();
        return () => {
            if (idleTimer) clearTimeout(idleTimer);
            events.forEach((ev) => window.removeEventListener(ev, resetTimer));
        };
    }, [auth, autoLockMinutes, isLocked]);

    // Initial Backend Sync after Login
    useEffect(() => {
        if (!auth) return;
        let cancelled = false;
        (async () => {
            const res = await backendApiCall('get_all_dashboard_data', {}, auth);
            if (cancelled || !res) return;
            if (Array.isArray(res.notes)) setNotes(res.notes);
            if (Array.isArray(res.trash)) setTrash(res.trash);
        })();
        return () => {
            cancelled = true;
        };
    }, [auth?.userId]);

    // Gentle Samira Greeting Bubble when logged in
    useEffect(() => {
        if (!auth || showAIChat) return;
        const t1 = setTimeout(() => {
            setSamiraPopup({
                show: true,
                text: `হ্যালো ${auth.name?.split(' ')[0] || ''}! কোনো নোট খুঁজতে বা সাহায্য লাগলে আমাকে বলুন।`
            });
        }, 4500);
        const t2 = setTimeout(() => {
            setSamiraPopup({ show: false, text: '' });
        }, 11500);
        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
        };
    }, [auth?.userId]);

    // Notes & Trash Handlers
    const handleSaveNote = (noteObj, isEdit) => {
        setNotes((prev) => {
            const next = isEdit
                ? prev.map((n) => (n.id === noteObj.id ? noteObj : n))
                : [noteObj, ...prev];
            backendApiCall('sync_notes', { notes: next }, auth);
            return next;
        });
        window.playSound('success');
        showToast(isEdit ? 'নোট আপডেট হয়েছে' : 'নতুন নোট সংরক্ষিত হয়েছে', 'success');
    };

    const handleTogglePin = (noteId) => {
        window.playSound('click');
        setNotes((prev) => {
            const next = prev.map((n) => (n.id === noteId ? { ...n, pinned: !n.pinned } : n));
            backendApiCall('sync_notes', { notes: next }, auth);
            return next;
        });
    };

    const handleMoveToTrash = (note) => {
        window.playSound('cancel');
        const trashedItem = { ...note, deletedAt: new Date().toISOString() };
        setNotes((prev) => {
            const next = prev.filter((n) => n.id !== note.id);
            backendApiCall('sync_notes', { notes: next }, auth);
            return next;
        });
        setTrash((prev) => {
            const next = [trashedItem, ...prev];
            backendApiCall('sync_trash', { trash: next }, auth);
            return next;
        });
        showToast('নোটটি Trash Bin-এ পাঠানো হয়েছে', 'info');
    };

    const handleRestoreFromTrash = (item) => {
        window.playSound('success');
        const { deletedAt, ...restoredNote } = item;
        restoredNote.updatedAt = new Date().toISOString();
        setTrash((prev) => {
            const next = prev.filter((t) => t.id !== item.id);
            backendApiCall('sync_trash', { trash: next }, auth);
            return next;
        });
        setNotes((prev) => {
            const next = [restoredNote, ...prev];
            backendApiCall('sync_notes', { notes: next }, auth);
            return next;
        });
        showToast('নোটটি সফলভাবে Restore হয়েছে', 'success');
    };

    const handlePermanentDelete = (itemId) => {
        window.playSound('error');
        setTrash((prev) => {
            const next = prev.filter((t) => t.id !== itemId);
            backendApiCall('sync_trash', { trash: next }, auth);
            return next;
        });
        showToast('নোটটি স্থায়ীভাবে ডিলিট করা হয়েছে', 'info');
    };

    const handleEmptyTrash = () => {
        window.playSound('error');
        setTrash([]);
        backendApiCall('sync_trash', { trash: [] }, auth);
        showToast('Trash Bin খালি করা হয়েছে', 'success');
    };

    const handleLogout = () => {
        window.playSound('cancel');
        setAuth(null);
        setIsLocked(false);
        setShowAIChat(false);
        showToast('নিরাপদে লগআউট সম্পন্ন হয়েছে', 'info');
    };

    // Draggable Chat Handlers
    const handleDragStart = (e) => {
        if (isChatFullscreen) return;
        const point = e.touches ? e.touches[0] : e;
        setIsDraggingChat(true);
        dragOffsetRef.current = {
            x: point.clientX - chatPos.x,
            y: point.clientY - chatPos.y
        };
    };

    useEffect(() => {
        if (!isDraggingChat) return;
        const onMove = (e) => {
            const point = e.touches ? e.touches[0] : e;
            setChatPos({
                x: point.clientX - dragOffsetRef.current.x,
                y: point.clientY - dragOffsetRef.current.y
            });
        };
        const onUp = () => setIsDraggingChat(false);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        window.addEventListener('touchmove', onMove, { passive: true });
        window.addEventListener('touchend', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            window.removeEventListener('touchmove', onMove);
            window.removeEventListener('touchend', onUp);
        };
    }, [isDraggingChat]);

    // Voice Command for Chat
    const toggleVoiceInput = () => {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
            showToast('আপনার ব্রাউজারে ভয়েস ইনপুট সাপোর্ট করে না', 'error');
            return;
        }
        if (isListening) {
            setIsListening(false);
            return;
        }
        try {
            const rec = new SpeechRec();
            rec.lang = 'bn-BD';
            rec.interimResults = false;
            rec.onstart = () => setIsListening(true);
            rec.onresult = (ev) => {
                const transcript = ev.results?.[0]?.[0]?.transcript || '';
                if (transcript) setAiInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
            };
            rec.onerror = () => setIsListening(false);
            rec.onend = () => setIsListening(false);
            rec.start();
        } catch (err) {
            setIsListening(false);
        }
    };

    // Samira AI Submit
    const handleAISubmit = async (e) => {
        e.preventDefault();
        const text = aiInput.trim();
        if (!text || aiLoading) return;

        window.playSound('click');
        const userMsg = {
            role: 'user',
            content: text,
            time: new Date().toISOString(),
            status: 'sent'
        };
        setAiMessages((prev) => [...prev, userMsg]);
        setAiInput('');
        setAiLoading(true);

        const res = await backendApiCall(
            'ai_chat',
            {
                message: text,
                role: auth?.role || 'User',
                city: auth?.city || 'Faridpur',
                notesCount: notes.length,
                trashCount: trash.length
            },
            auth
        );

        setAiLoading(false);

        // Mark user message as seen
        setAiMessages((prev) =>
            prev.map((m, idx) => (idx === prev.length - 1 && m.role === 'user' ? { ...m, status: 'seen' } : m))
        );

        let replyText = res?.reply || res?.response || res?.message;
        if (!replyText || res?.status === 'offline_fallback') {
            const lower = text.toLowerCase();
            if (lower.includes('note') || lower.includes('নোট')) {
                replyText = `আপনার বর্তমানে মোট **${notes.length}টি** সক্রিয় নোট এবং **${trash.length}টি** নোট Trash Bin-এ আছে। নতুন নোট যোগ করতে **Smart Notes** ট্যাবে গিয়ে **New Note** চাপুন।`;
            } else if (lower.includes('trash') || lower.includes('ডিলিট') || lower.includes('restore')) {
                replyText = `ডিলিট করা নোটগুলো **Trash Bin**-এ ৩০ দিন পর্যন্ত নিরাপদ থাকে। সেখান থেকে **Restore** বাটনে ক্লিক করলেই নোটটি আবার মূল তালিকায় ফিরে আসবে।`;
            } else if (lower.includes('privacy') || lower.includes('lock') || lower.includes('লক')) {
                replyText = `**Settings** পেজ থেকে আপনি **Stealth Privacy Masking (000)** এবং **Auto-Lock Timer** চালু করতে পারবেন, যাতে আপনার স্ক্রিনের তথ্য সুরক্ষিত থাকে।`;
            } else {
                replyText = `ধন্যবাদ **${auth?.name || 'Member'}**! আমি আপনার বার্তাটি পেয়েছি। সাপোর্ট বা সরাসরি কথা বলার জন্য আমাদের WhatsApp (${APP_CONFIG.supportPhone})-এও যোগাযোগ করতে পারেন।`;
            }
        }

        window.playSound('notification');
        setAiMessages((prev) => [
            ...prev,
            {
                role: 'model',
                content: replyText,
                time: new Date().toISOString(),
                status: 'new'
            }
        ]);
    };

    // If Not Logged In -> Render Role-Based Login Screen
    if (!auth) {
        return (
            <>
                <LoginView
                    onLoginSuccess={(userData, isPriv) => {
                        setAuth(userData, isPriv);
                        showToast(`স্বাগতম, ${userData.name} (${userData.role})`, 'success');
                    }}
                    isDarkMode={isDarkMode}
                    setIsDarkMode={setIsDarkMode}
                    privacyMode={privacyMode}
                    setPrivacyMode={setPrivacyMode}
                    showToast={showToast}
                />
                {/* Global Toasts */}
                <div className="fixed top-4 right-4 z-[999999] space-y-2 pointer-events-none">
                    {toasts.map((t) => (
                        <div
                            key={t.id}
                            className={`px-3.5 py-2.5 text-xs font-bold border shadow-md toast-enter pointer-events-auto ${
                                t.type === 'error'
                                    ? 'bg-red-600 text-white border-red-700'
                                    : t.type === 'success'
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-gray-900 text-white border-gray-800'
                            }`}
                        >
                            {t.message}
                        </div>
                    ))}
                </div>
            </>
        );
    }

    const roleMeta = ROLES_CONFIG[auth.role] || ROLES_CONFIG.User;
    const navItems = [
        { id: 'notes', label: 'Smart Notes', icon: 'file-text', badge: notes.length },
        { id: 'trash', label: 'Trash Bin', icon: 'trash-2', badge: trash.length },
        { id: 'settings', label: 'Settings', icon: 'settings', badge: null }
    ];

    return (
        <div className="min-h-screen w-full flex flex-col md:flex-row bg-[#f8fafc] dark:bg-[#0f0f0f] text-gray-800 dark:text-gray-200">
            {/* Screen Lock Overlay for Login Privacy */}
            {isLocked && (
                <div className="fixed inset-0 z-[999998] bg-gray-950/95 backdrop-blur-md flex items-center justify-center p-4">
                    <div className="w-full max-w-xs glass-panel bg-white dark:bg-[#181818] p-6 text-center space-y-4 border border-white/10">
                        <div className="w-12 h-12 mx-auto bg-amber-500/15 text-amber-500 flex items-center justify-center">
                            <Icon name="lock" className="w-6 h-6" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-gray-900 dark:text-white">
                                Workspace Locked
                            </h3>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                {auth.name} • {roleMeta.label}
                            </p>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                setIsLocked(false);
                                setUnlockInput('');
                                window.playSound('success');
                            }}
                            className="space-y-3"
                        >
                            <input
                                type="password"
                                value={unlockInput}
                                onChange={(e) => setUnlockInput(e.target.value)}
                                placeholder="পাসওয়ার্ড বা পিন লিখে আনলক করুন"
                                className="w-full input-style px-3 py-2 text-sm text-center"
                                required
                            />
                            <button
                                type="submit"
                                className="w-full py-2 bg-[#005fb8] text-white text-xs font-bold win-button"
                            >
                                Unlock Workspace
                            </button>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="w-full py-1.5 text-xs text-red-500 hover:underline"
                            >
                                Switch Account / Logout
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Desktop Sidebar (Clean 3-Menu Architecture) */}
            <aside
                className={`hidden md:flex flex-col justify-between bg-white dark:bg-[#161616] border-r border-gray-200/80 dark:border-white/5 transition-all duration-200 shrink-0 ${
                    sidebarCollapsed ? 'sidebar-collapsed w-[72px]' : 'w-60'
                }`}
            >
                <div className="p-3 space-y-4">
                    {/* Brand Header */}
                    <div className="flex items-center justify-between gap-2 px-1.5 py-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <img
                                src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgfKRu6gbAKqQoIlMxINP7mnBcaoVrBuzacyV4NQsp_YvhKqCBYPJ2ixy7Im9qovlwVDE77rW3P-akLkVXOTlWY6tEThwQJILDDAN_1dCx_mDu92WSgtvX9sQMBMDi_-rqZIEMQVJUypFmG66rXmmJ0lkTD1ECNpKiixXTWyouqFAApTI2WiMtN8_GzJgPB/s16000-rw/Faridpur%20It%20Institute%20Red%20Logo%20Icon%20webp.webp"
                                alt="Logo"
                                className="w-7 h-7 object-contain shrink-0"
                            />
                            <div className="hide-on-collapse min-w-0">
                                <span className="font-bold text-xs text-gray-900 dark:text-white block truncate">
                                    {APP_CONFIG.brandName}
                                </span>
                                <span className="text-[10px] text-gray-400 block truncate">
                                    {auth.city || 'Faridpur'}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setSidebarCollapsed(!sidebarCollapsed);
                            }}
                            className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-white"
                            title="Toggle Sidebar"
                        >
                            <Icon name={sidebarCollapsed ? 'panel-left-open' : 'panel-left-close'} className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Navigation Links */}
                    <nav className="space-y-1">
                        {navItems.map((item) => {
                            const active = currentRoute === item.id;
                            return (
                                <a
                                    key={item.id}
                                    href={`#${item.id}`}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        window.playSound('click');
                                        setCurrentRoute(item.id);
                                    }}
                                    className={`flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs font-bold transition-colors ${
                                        active
                                            ? 'bg-[#005fb8] text-white'
                                            : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/[0.04]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <Icon name={item.icon} className="w-4 h-4 shrink-0" />
                                        <span className="truncate">{item.label}</span>
                                    </div>
                                    {item.badge !== null && item.badge > 0 && (
                                        <span
                                            className={`hide-on-collapse px-1.5 py-0.5 text-[10px] font-numbers ${
                                                active
                                                    ? 'bg-white/20 text-white'
                                                    : 'bg-gray-200/80 dark:bg-white/10 text-gray-700 dark:text-gray-300'
                                            }`}
                                        >
                                            {item.badge}
                                        </span>
                                    )}
                                </a>
                            );
                        })}
                    </nav>
                </div>

                {/* Bottom User & Logout Card */}
                <div className="p-3 border-t border-gray-200/70 dark:border-white/5 space-y-2">
                    <div className="hide-on-collapse px-2 py-1.5 bg-gray-50 dark:bg-white/[0.03]">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {auth.name}
                        </p>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 text-[10px] font-bold border ${roleMeta.badgeColor}`}>
                            {roleMeta.label}
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                        title="Logout"
                    >
                        <Icon name="log-out" className="w-4 h-4 shrink-0" />
                        <span className="hide-on-collapse">Logout</span>
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
                {/* Top Sticky Header */}
                <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#161616]/95 border-b border-gray-200/80 dark:border-white/5 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <img
                            src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgfKRu6gbAKqQoIlMxINP7mnBcaoVrBuzacyV4NQsp_YvhKqCBYPJ2ixy7Im9qovlwVDE77rW3P-akLkVXOTlWY6tEThwQJILDDAN_1dCx_mDu92WSgtvX9sQMBMDi_-rqZIEMQVJUypFmG66rXmmJ0lkTD1ECNpKiixXTWyouqFAApTI2WiMtN8_GzJgPB/s16000-rw/Faridpur%20It%20Institute%20Red%20Logo%20Icon%20webp.webp"
                            alt="Logo"
                            className="w-6 h-6 object-contain md:hidden"
                        />
                        <h1 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                            {navItems.find((n) => n.id === currentRoute)?.label || 'Workspace'}
                        </h1>
                        <span className={`hidden sm:inline-block px-2 py-0.5 text-[10px] font-bold border ${roleMeta.badgeColor}`}>
                            {roleMeta.label}
                        </span>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setPrivacyMode(!privacyMode);
                            }}
                            className={`px-2.5 py-1.5 text-xs font-semibold border flex items-center gap-1 win-button ${
                                privacyMode
                                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                                    : 'bg-gray-50 dark:bg-white/[0.04] border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300'
                            }`}
                            title="Toggle Privacy Masking"
                        >
                            <Icon name={privacyMode ? 'eye-off' : 'eye'} className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{privacyMode ? 'Masked' : 'Privacy'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setIsDarkMode(!isDarkMode);
                            }}
                            className="p-1.5 bg-gray-50 dark:bg-white/[0.04] border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 win-button"
                            title="Toggle Theme"
                        >
                            <Icon name={isDarkMode ? 'sun' : 'moon'} className="w-4 h-4" />
                        </button>

                        <button
                            type="button"
                            onClick={handleLogout}
                            className="md:hidden p-1.5 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 win-button"
                            title="Logout"
                        >
                            <Icon name="log-out" className="w-4 h-4" />
                        </button>
                    </div>
                </header>

                {/* Active Route Viewport */}
                <main id="fit-main-scroll" className="flex-1 p-3 sm:p-6 max-w-6xl w-full mx-auto">
                    {currentRoute === 'notes' && (
                        <SmartNotesView
                            notes={notes}
                            onSaveNote={handleSaveNote}
                            onTogglePin={handleTogglePin}
                            onMoveToTrash={handleMoveToTrash}
                            auth={auth}
                            showToast={showToast}
                        />
                    )}

                    {currentRoute === 'trash' && (
                        <TrashBinView
                            trash={trash}
                            onRestoreItem={handleRestoreFromTrash}
                            onPermanentDelete={handlePermanentDelete}
                            onEmptyTrash={handleEmptyTrash}
                            auth={auth}
                        />
                    )}

                    {currentRoute === 'settings' && (
                        <SettingsView
                            auth={auth}
                            setAuth={setAuth}
                            isDarkMode={isDarkMode}
                            setIsDarkMode={setIsDarkMode}
                            privacyMode={privacyMode}
                            setPrivacyMode={setPrivacyMode}
                            soundEnabled={soundEnabled}
                            setSoundEnabled={setSoundEnabled}
                            autoLockMinutes={autoLockMinutes}
                            setAutoLockMinutes={setAutoLockMinutes}
                            onLockNow={() => {
                                window.playSound('click');
                                setIsLocked(true);
                            }}
                            notes={notes}
                            trash={trash}
                            showToast={showToast}
                        />
                    )}
                </main>
            </div>

            {/* Mobile Bottom Navigation Bar */}
            <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-[#161616] border-t border-gray-200 dark:border-white/10 grid grid-cols-3">
                {navItems.map((item) => {
                    const active = currentRoute === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setCurrentRoute(item.id);
                            }}
                            className={`py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-bold ${
                                active
                                    ? 'text-[#005fb8] dark:text-[#60cdff]'
                                    : 'text-gray-500 dark:text-gray-400'
                            }`}
                        >
                            <div className="relative">
                                <Icon name={item.icon} className="w-4 h-4" />
                                {item.badge !== null && item.badge > 0 && (
                                    <span className="absolute -top-1.5 -right-2.5 px-1 text-[9px] bg-[#005fb8] text-white font-numbers">
                                        {item.badge}
                                    </span>
                                )}
                            </div>
                            <span>{item.label}</span>
                        </button>
                    );
                })}
            </nav>

            {/* Floating WhatsApp / Samira AI Support Button */}
            {!showAIChat && (
                <div className="fixed bottom-20 right-4 md:bottom-8 md:right-8 z-[9999] flex flex-col items-end">
                    {samiraPopup.show && (
                        <div className="mb-3 mr-1 bg-white dark:bg-[#202c33] text-gray-800 dark:text-white px-4 py-2.5 rounded-2xl rounded-br-sm shadow-xl border border-gray-200 dark:border-gray-700 animate-in zoom-in-95 fade-in max-w-[230px] relative">
                            <p className="text-[12.5px] font-medium leading-snug">{samiraPopup.text}</p>
                        </div>
                    )}
                    <div className="relative flex items-center justify-center mt-1">
                        <div className="absolute inset-0 bg-[#25D366] rounded-full animate-ping opacity-30" />
                        <button
                            type="button"
                            onClick={() => {
                                window.playSound('click');
                                setShowAIChat(true);
                                setSamiraPopup({ show: false, text: '' });
                            }}
                            className="relative w-12 h-12 bg-gradient-to-tr from-[#128C7E] to-[#25D366] text-white rounded-full shadow-lg flex items-center justify-center hover:scale-105 transition-transform border border-white/30"
                            title="Chat with Samira AI"
                        >
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.888-.788-1.489-1.761-1.663-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.052 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}

            {/* Floating Samira AI Chat Window */}
            {showAIChat && (
                <div
                    className={`fixed z-[99999] bg-[#efeae2] dark:bg-[#0b141a] shadow-[0_15px_50px_rgba(0,0,0,0.25)] border border-white/50 dark:border-gray-800/50 flex flex-col overflow-hidden ${
                        isChatFullscreen
                            ? 'inset-0 w-full h-[100dvh]'
                            : 'bottom-4 right-4 sm:bottom-6 sm:right-6 md:right-8 w-[calc(100vw-32px)] sm:w-[440px] md:w-[480px] h-[640px] max-h-[88vh]'
                    }`}
                    style={{
                        backgroundImage: isDarkMode
                            ? 'none'
                            : 'url("https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png")',
                        backgroundBlendMode: 'multiply',
                        transform: isChatFullscreen ? 'none' : `translate(${chatPos.x}px, ${chatPos.y}px)`
                    }}
                >
                    {/* Chat Header */}
                    <div
                        onMouseDown={handleDragStart}
                        onTouchStart={handleDragStart}
                        className={`px-4 py-3 bg-[#008069] dark:bg-[#202c33] flex justify-between items-center text-white shrink-0 select-none ${
                            isChatFullscreen ? '' : 'cursor-grab active:cursor-grabbing'
                        }`}
                    >
                        <div className="flex items-center gap-3 pointer-events-none">
                            <div className="relative shrink-0">
                                <img
                                    src="https://img.freepik.com/free-photo/smiley-young-blogger-with-headset_23-2148538848.jpg?semt=ais_hybrid&w=740&q=80"
                                    alt="Samira"
                                    className="w-10 h-10 rounded-full object-cover border-2 border-white/20"
                                />
                                <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[#008069] dark:border-[#202c33] rounded-full" />
                            </div>
                            <div>
                                <h3 className="font-bold text-[15px] leading-tight flex items-center gap-1.5">
                                    {roleMeta.canAccessSystemAI ? 'Samira Islam Mam' : 'Samira Islam'}
                                    <svg className="w-4 h-4 text-blue-300" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                    </svg>
                                </h3>
                                <p className="text-[11px] text-white/80 mt-0.5">
                                    {roleMeta.canAccessSystemAI ? 'System AI Assistant' : 'Support Executive'}
                                </p>
                            </div>
                        </div>

                        <div
                            className="flex items-center gap-1"
                            onMouseDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                        >
                            <button
                                type="button"
                                onClick={() => {
                                    window.playSound('click');
                                    setIsChatFullscreen(!isChatFullscreen);
                                    setChatPos({ x: 0, y: 0 });
                                }}
                                className="p-1.5 hover:bg-white/20 text-white/80 hover:text-white"
                                title={isChatFullscreen ? 'Minimize' : 'Fullscreen'}
                            >
                                <Icon name={isChatFullscreen ? 'minimize-2' : 'maximize-2'} className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    window.playSound('cancel');
                                    setShowAIChat(false);
                                    setIsChatFullscreen(false);
                                    setChatPos({ x: 0, y: 0 });
                                }}
                                className="p-1.5 hover:bg-red-500 text-white/80 hover:text-white"
                                title="Close"
                            >
                                <Icon name="x" className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Messages Feed */}
                    <div
                        className={`flex-1 overflow-y-auto p-4 space-y-3.5 hide-scrollbar ${
                            isChatFullscreen ? 'px-6 md:px-24' : ''
                        }`}
                    >
                        {aiMessages.map((msg, idx) => (
                            <div
                                key={idx}
                                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                            >
                                <div
                                    style={{ wordBreak: 'break-word' }}
                                    className={`relative px-3 pt-2 pb-5 text-[14px] min-w-[90px] shadow-xs ${
                                        msg.role === 'user'
                                            ? 'max-w-[85%] bg-[#d9fdd3] text-[#111b21] dark:bg-[#005c4b] dark:text-white'
                                            : 'max-w-[90%] bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef]'
                                    }`}
                                >
                                    {msg.role === 'user' ? (
                                        <div dangerouslySetInnerHTML={{ __html: formatSafeChatHtml(msg.content) }} />
                                    ) : idx === aiMessages.length - 1 && msg.status === 'new' ? (
                                        <TypewriterMessage content={msg.content} />
                                    ) : (
                                        <div dangerouslySetInnerHTML={{ __html: formatSafeChatHtml(msg.content) }} />
                                    )}
                                    <span
                                        className={`text-[10px] absolute bottom-1 right-2 flex items-center ${
                                            msg.role === 'user'
                                                ? 'text-[#667781] dark:text-[#ffffff99]'
                                                : 'text-[#667781] dark:text-[#8696a0]'
                                        }`}
                                    >
                                        {moment(msg.time || new Date()).format('hh:mm A')}
                                        {msg.role === 'user' && (
                                            <Icon
                                                name={msg.status === 'sent' ? 'check' : 'check-check'}
                                                className={`w-3.5 h-3.5 inline ml-1 ${
                                                    msg.status === 'seen' ? 'text-[#53bdeb]' : 'text-gray-400'
                                                }`}
                                            />
                                        )}
                                    </span>
                                </div>

                                {msg.role === 'model' && (
                                    <button
                                        type="button"
                                        onClick={() => copyTextToClipboard(msg.content, showToast)}
                                        className="flex items-center gap-1 mt-1 ml-1 text-[10px] font-bold text-gray-500 hover:text-[#005fb8] dark:text-gray-400 dark:hover:text-[#60cdff] px-1.5 py-0.5"
                                    >
                                        <Icon name="copy" className="w-3 h-3" /> কপি
                                    </button>
                                )}
                            </div>
                        ))}

                        {aiLoading && (
                            <div className="flex justify-start">
                                <div className="bg-white dark:bg-[#202c33] px-4 py-3 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" />
                                    <span
                                        className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                                        style={{ animationDelay: '0.15s' }}
                                    />
                                    <span
                                        className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"
                                        style={{ animationDelay: '0.3s' }}
                                    />
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Chat Input Bar */}
                    <div
                        className={`p-2.5 bg-[#f0f2f5] dark:bg-[#202c33] shrink-0 ${
                            isChatFullscreen ? 'px-6 md:px-24 py-3.5' : ''
                        }`}
                    >
                        <form onSubmit={handleAISubmit} className="flex gap-2 items-center">
                            <button
                                type="button"
                                onClick={toggleVoiceInput}
                                className={`p-2.5 border transition-colors ${
                                    isListening
                                        ? 'bg-red-500 text-white border-red-600 animate-pulse'
                                        : 'bg-white dark:bg-[#2a3942] text-gray-600 dark:text-gray-300 border-gray-200 dark:border-white/10'
                                }`}
                                title="Voice Input"
                            >
                                <Icon name="mic" className="w-4 h-4" />
                            </button>

                            <input
                                type="text"
                                value={aiInput}
                                onChange={(e) => setAiInput(e.target.value)}
                                placeholder="সামিরাকে কিছু জিজ্ঞেস করুন..."
                                className="flex-1 bg-white dark:bg-[#2a3942] text-gray-900 dark:text-white px-3.5 py-2 text-sm border border-gray-200 dark:border-white/10 focus:outline-none"
                            />

                            <button
                                type="submit"
                                disabled={!aiInput.trim() || aiLoading}
                                className="p-2.5 bg-[#008069] hover:bg-[#006d59] disabled:opacity-50 text-white transition-colors"
                                title="Send"
                            >
                                <Icon name="send" className="w-4 h-4" />
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Global Toast Notifications */}
            <div className="fixed top-4 right-4 z-[999999] space-y-2 pointer-events-none">
                {toasts.map((t) => (
                    <div
                        key={t.id}
                        className={`px-3.5 py-2.5 text-xs font-bold border shadow-md toast-enter pointer-events-auto ${
                            t.type === 'error'
                                ? 'bg-red-600 text-white border-red-700'
                                : t.type === 'success'
                                ? 'bg-emerald-600 text-white border-emerald-700'
                                : 'bg-gray-900 text-white border-gray-800'
                        }`}
                    >
                        {t.message}
                    </div>
                ))}
            </div>
        </div>
    );
};

/* ============================================================================
   9. REACT 18 MOUNT ENTRYPOINT
============================================================================ */
const rootElement = document.getElementById('root');
if (rootElement) {
    const root = ReactDOM.createRoot(rootElement);
    root.render(<App />);
}
