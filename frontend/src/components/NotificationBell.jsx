import { useCallback, useEffect, useRef, useState } from 'react';
import apiClient from '../utils/axios.jsx';
import { mapNotification, subscribeNotifications } from '../utils/notificationStream.js';
import { ExtensionSlot } from './ExtensionSlot.jsx';

const PAGE_SIZE = 10;

const TABS = [
    { key: 'unread', label: '未读', endpoint: '/getUnreadNotifications', emptyTitle: '暂无未读通知', emptyDesc: '所有通知都已处理完' },
    { key: 'read', label: '已读', endpoint: '/getReadNotifications', emptyTitle: '暂无已读通知', emptyDesc: '读过的通知会出现在这里' },
];

export default function NotificationBell() {
    const [open, setOpen] = useState(false);
    const [tab, setTab] = useState('unread');
    const [items, setItems] = useState([]);
    const [total, setTotal] = useState(0);
    const [pageNum, setPageNum] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [extraUnreadCount, setExtraUnreadCount] = useState(0);
    const containerRef = useRef(null);
    const openRef = useRef(open);
    const tabRef = useRef(tab);

    const currentTab = TABS.find(t => t.key === tab) || TABS[0];
    const hasMore = items.length < total;

    const fetchList = useCallback(async (tabKey, page, append = false) => {
        const tabConfig = TABS.find(t => t.key === tabKey) || TABS[0];
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        try {
            const response = await apiClient.get(tabConfig.endpoint, {
                params: { pageNum: page, pageSize: PAGE_SIZE },
            });
            if (response.code === 200 && response.data) {
                const list = (response.data.data || []).map(mapNotification);
                setItems(prev => (append ? [...prev, ...list] : list));
                setPageNum(page);
                setTotal(response.data.total ?? 0);
                if (tabKey === 'unread' && page === 1) {
                    setUnreadCount(response.data.total ?? 0);
                }
            }
        } catch (error) {
            console.error('加载通知失败:', error);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, []);

    const fetchUnreadCount = useCallback(async () => {
        try {
            const response = await apiClient.get('/getUnreadNotifications', {
                params: { pageNum: 1, pageSize: 1 },
            });
            if (response.code === 200 && response.data) {
                setUnreadCount(response.data.total ?? 0);
            }
        } catch (error) {
            console.error('获取未读通知数失败:', error);
        }
    }, []);

    useEffect(() => {
        fetchUnreadCount();
    }, [fetchUnreadCount]);

    useEffect(() => {
        openRef.current = open;
    }, [open]);

    useEffect(() => {
        tabRef.current = tab;
    }, [tab]);

    useEffect(() => subscribeNotifications((event, payload) => {
        if (event === 'notification' && payload) {
            const item = mapNotification(payload);
            if (openRef.current && tabRef.current === 'unread') {
                setItems(prev => (prev.some(n => n.id === item.id) ? prev : [item, ...prev]));
                setTotal(prev => prev + 1);
            }
            fetchUnreadCount();
        } else if (event === 'notification-read' && payload) {
            setItems(prev => prev.map(item => (item.id === payload.id ? { ...item, read: true } : item)));
            fetchUnreadCount();
        } else if (event === 'notification-delete' && payload) {
            setItems(prev => prev.filter(item => item.id !== payload.id));
            setTotal(prev => Math.max(0, prev - 1));
            fetchUnreadCount();
        }
    }), [fetchUnreadCount]);

    useEffect(() => {
        if (!open) return;
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                setOpen(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const openPanel = () => {
        setOpen(true);
        fetchList(tab, 1, false);
        fetchUnreadCount();
    };

    const toggleOpen = () => {
        if (open) {
            setOpen(false);
        } else {
            openPanel();
        }
    };

    const switchTab = (tabKey) => {
        if (tabKey === tab) return;
        setTab(tabKey);
        setItems([]);
        setTotal(0);
        setPageNum(1);
        fetchList(tabKey, 1, false);
    };

    const loadMore = () => {
        if (loadingMore || loading) return;
        fetchList(tab, pageNum + 1, true);
    };

    const handleMarkRead = async (id) => {
        try {
            const response = await apiClient.post('/readSystematicNotification', null, {
                params: { id },
            });
            if (response.code === 200) {
                setItems(prev => prev.map(item => (item.id === id ? { ...item, read: true } : item)));
                setUnreadCount(prev => Math.max(0, prev - 1));
            }
        } catch (error) {
            console.error('标记已读失败:', error);
        }
    };

    const handleDelete = async (id) => {
        try {
            const response = await apiClient.post('/deleteSystematicNotification', null, {
                params: { id },
            });
            if (response.code === 200) {
                const target = items.find(item => item.id === id);
                setItems(prev => prev.filter(item => item.id !== id));
                setTotal(prev => Math.max(0, prev - 1));
                if (target && !target.read) {
                    setUnreadCount(prev => Math.max(0, prev - 1));
                }
            }
        } catch (error) {
            console.error('删除通知失败:', error);
        }
    };

    const handleRefresh = () => {
        fetchList(tab, 1, false);
        fetchUnreadCount();
    };

    const totalUnreadCount = unreadCount + extraUnreadCount;

    return (
        <div ref={containerRef} className="relative">
            <ExtensionSlot
                name="notification:count"
                onCount={(count) => setExtraUnreadCount(
                    typeof count === 'number' && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0
                )}
            />
            <button
                onClick={toggleOpen}
                className="relative p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-all duration-200"
                aria-label="通知"
                aria-haspopup="true"
                aria-expanded={open}
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {totalUnreadCount > 0 && (
                    <span className="absolute top-0.5 right-0 min-w-[14px] h-3.5 px-1 rounded-full bg-blue-500 text-white text-[9px] leading-[14px] font-medium text-center">
                        {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                    </span>
                )}
            </button>

            {open && (
                <div
                    className="notification-container fixed left-4 right-4 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px] bg-white rounded-lg shadow-lg border border-gray-200 z-50"
                    role="dialog"
                    aria-label="通知列表"
                >
                    <div className="flex items-center justify-between px-4 pt-3 pb-1">
                        <h3 className="notification-title text-base font-semibold text-gray-900">通知</h3>
                        <div className="flex items-center gap-4">
                            {TABS.map(t => (
                                <button
                                    key={t.key}
                                    onClick={() => switchTab(t.key)}
                                    className={`notification-tab ${tab === t.key ? 'notification-tab-active' : ''}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <ExtensionSlot name="notification:panel" closePanel={() => setOpen(false)} />

                    <div className="px-2 pb-2 h-[360px] max-h-[calc(100vh-100px)] overflow-y-auto hide-scrollbar">
                        {loading && items.length === 0 ? (
                            <div className="notification-list">
                                {[0, 1, 2].map(i => (
                                    <div key={i} className="flex items-start gap-2.5 px-2 py-3">
                                        <div className="flex w-2 justify-center pt-1.5 shrink-0">
                                            <span className="h-1.5 w-1.5 rounded-full bg-gray-200 animate-pulse" />
                                        </div>
                                        <div className="flex-1 space-y-2">
                                            <div className="h-3.5 w-24 rounded bg-gray-200 animate-pulse" />
                                            <div className="h-3 w-3/4 rounded bg-gray-200 animate-pulse" />
                                            <div className="h-2.5 w-28 rounded bg-gray-200 animate-pulse" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : items.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center">
                                <div className="notification-empty-icon w-10 h-10 rounded-full flex items-center justify-center mb-2.5">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                                    </svg>
                                </div>
                                <p className="text-sm font-medium text-gray-700">{currentTab.emptyTitle}</p>
                                <p className="text-xs text-gray-400 mt-1 mb-3">{currentTab.emptyDesc}</p>
                                <button
                                    onClick={handleRefresh}
                                    className="px-3 py-1 text-xs rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors duration-150"
                                >
                                    刷新
                                </button>
                            </div>
                        ) : (
                            <div className="notification-list">
                                {items.map(item => (
                                    <div
                                        key={item.id}
                                        className={`notification-item flex items-start gap-2.5 rounded-md px-2 py-3 transition-colors duration-200 ${
                                            item.read ? 'notification-item-read' : 'notification-item-unread'
                                        }`}
                                    >
                                        <div className="flex w-2 justify-center pt-1.5 shrink-0">
                                            <span className="notification-dot" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="notification-item-title">{item.title}</h4>
                                            <p className="notification-item-content line-clamp-2">{item.content}</p>
                                            <div className="mt-1.5 flex items-center gap-2.5">
                                                <time className="notification-time">{item.time}</time>
                                                <span className="notification-sep" aria-hidden="true"></span>
                                                <span className="notification-actions inline-flex items-center gap-2.5">
                                                    {!item.read && (
                                                        <button
                                                            onClick={() => handleMarkRead(item.id)}
                                                            className="notification-btn-read"
                                                        >
                                                            标为已读
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => handleDelete(item.id)}
                                                        className="notification-btn-delete"
                                                    >
                                                        删除
                                                    </button>
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {hasMore && (
                                    <button
                                        onClick={loadMore}
                                        disabled={loadingMore}
                                        className="w-full py-2.5 text-xs text-gray-500 hover:text-blue-600 transition-colors duration-150"
                                    >
                                        {loadingMore ? '加载中...' : '加载更多'}
                                    </button>
                                )}
                                {!hasMore && items.length > 0 && (
                                    <div className="notification-footer notification-no-more text-center text-xs text-gray-400 pt-3 pb-1 mt-1">
                                        没有更多通知了
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
