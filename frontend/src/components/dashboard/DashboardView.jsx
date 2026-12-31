import { useState, useEffect, useRef, useCallback } from 'react';
import { getIcon, getIconColor } from '../../utils/IconUtils';
import { useNavigate } from 'react-router-dom';
import apiClient from "../../utils/axios.jsx";
import { ExtensionSlot } from '../ExtensionSlot.jsx';
import { mapNotification, subscribeNotifications } from '../../utils/notificationStream.js';

const NOTIFICATION_ENDPOINTS = {
    all: '/getsystematicNotification',
    unread: '/getUnreadNotifications',
    read: '/getReadNotifications',
};

const getSystematicNotifications = (pageNum, pageSize, tab = 'all') => {
    return apiClient.get(NOTIFICATION_ENDPOINTS[tab], {
        params: { pageNum, pageSize }
    });
};

const NOTIFICATION_TABS = [
    { key: 'all', label: '全部' },
    { key: 'unread', label: '未读' },
    { key: 'read', label: '已读' },
];

const NOTIFICATION_EMPTY_COPY = {
    all: { title: '暂无通知', desc: '有新的系统消息或评论提醒时会出现在这里' },
    unread: { title: '暂无未读通知', desc: '所有通知都已处理完' },
    read: { title: '暂无已读通知', desc: '读过的通知会归档在这里' },
};

export default function DashboardView({ stats, quickActions }) {
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [pageNum, setPageNum] = useState(1);
    const [pageSize] = useState(10);
    const [hasMore, setHasMore] = useState(true);
    const [activeTab, setActiveTab] = useState('unread');
    const [counts, setCounts] = useState({ all: null, unread: null, read: null });
    const observerTarget = useRef(null);
    const activeTabRef = useRef(activeTab);

    const markNotificationAsRead = async (id) => {
        return apiClient.post('/readSystematicNotification', null, {
            params: { id }
        });
    };

    const deleteNotification = async (id) => {
        return apiClient.post('/deleteSystematicNotification', null, {
            params: { id }
        });
    };

    const loadNotifications = useCallback(async (page, isLoadMore = false) => {
        try {
            if (isLoadMore) {
                setLoadingMore(true);
            } else {
                setLoading(true);
            }

            const response = await getSystematicNotifications(page, pageSize, activeTab);

            if (response.code === 200 && response.data && response.data.data) {
                const formattedNotifications = response.data.data.map(mapNotification);

                if (isLoadMore) {
                    setNotifications(prev => [...prev, ...formattedNotifications]);
                } else {
                    setNotifications(formattedNotifications);
                }

                const totalPages = response.data.total_pages || 0;
                setHasMore(page < totalPages);

                if (!isLoadMore) {
                    const total = response.data.total ?? 0;
                    setCounts(prev => {
                        const next = { ...prev, [activeTab]: total };
                        if (activeTab === 'all') {
                            next.all = total;
                        } else if (next.unread != null && next.read != null) {
                            next.all = next.unread + next.read;
                        }
                        return next;
                    });
                }
            }
        } catch (error) {
            console.error('加载通知失败:', error);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [pageSize, activeTab]);

    useEffect(() => {
        loadNotifications(1, false);
    }, []);

    const refreshCounts = useCallback(async () => {
        try {
            const [unreadRes, readRes] = await Promise.all([
                getSystematicNotifications(1, 1, 'unread'),
                getSystematicNotifications(1, 1, 'read'),
            ]);
            if (unreadRes?.code === 200 && readRes?.code === 200) {
                const unread = unreadRes.data?.total ?? 0;
                const read = readRes.data?.total ?? 0;
                setCounts({ all: unread + read, unread, read });
            }
        } catch (error) {
            console.warn('加载通知计数失败:', error);
        }
    }, []);

    useEffect(() => {
        refreshCounts();
    }, [refreshCounts]);

    useEffect(() => {
        activeTabRef.current = activeTab;
    }, [activeTab]);

    useEffect(() => subscribeNotifications((event, payload) => {
        if (event === 'notification' && payload) {
            const item = mapNotification(payload);
            if (activeTabRef.current === 'unread' || activeTabRef.current === 'all') {
                setNotifications(prev => (prev.some(n => n.id === item.id) ? prev : [item, ...prev]));
            }
            refreshCounts();
        } else if (event === 'notification-read' && payload) {
            setNotifications(prev => prev.map(n => (n.id === payload.id ? { ...n, read: true } : n)));
            refreshCounts();
        } else if (event === 'notification-delete' && payload) {
            setNotifications(prev => prev.filter(n => n.id !== payload.id));
            refreshCounts();
        }
    }), [refreshCounts]);

    useEffect(() => {
        setPageNum(1);
        setNotifications([]);
        loadNotifications(1, false);
    }, [activeTab]);

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
                    const nextPage = pageNum + 1;
                    setPageNum(nextPage);
                    loadNotifications(nextPage, true);
                }
            },
            { threshold: 0.1 }
        );

        if (observerTarget.current) {
            observer.observe(observerTarget.current);
        }

        return () => {
            if (observerTarget.current) {
                observer.unobserve(observerTarget.current);
            }
        };
    }, [hasMore, loadingMore, loading, pageNum, loadNotifications]);

    const handleMarkAsRead = async (id) => {
        try {
            const response = await markNotificationAsRead(id);
            if (response.code === 200) {
                setNotifications(prev =>
                    prev.map(notif =>
                        notif.id === id ? { ...notif, read: true } : notif
                    )
                );
                setCounts(prev => ({
                    ...prev,
                    unread: prev.unread != null ? Math.max(0, prev.unread - 1) : prev.unread,
                    read: prev.read != null ? prev.read + 1 : prev.read,
                }));
            } else {
                console.error('标记已读失败:', response.message);
            }
        } catch (error) {
            console.error('标记已读失败:', error);
        }
    };

    const handleDeleteNotification = async (id) => {
        try {
            const response = await deleteNotification(id);
            if (response.code === 200) {
                const target = notifications.find(notif => notif.id === id);
                setNotifications(prev => prev.filter(notif => notif.id !== id));
                setCounts(prev => {
                    const next = { ...prev };
                    if (next.all != null) next.all = Math.max(0, next.all - 1);
                    if (target && !target.read) {
                        if (next.unread != null) next.unread = Math.max(0, next.unread - 1);
                    } else if (target && target.read) {
                        if (next.read != null) next.read = Math.max(0, next.read - 1);
                    }
                    return next;
                });
            } else {
                console.error('删除通知失败:', response.message);
            }
        } catch (error) {
            console.error('删除通知失败:', error);
        }
    };

    if (!stats || !quickActions) {
        return <div>加载中...</div>
    }

    const handleQuickActionClick = (link) => {
        if (link) {
            navigate(link);
        }
    };

    const emptyCopy = NOTIFICATION_EMPTY_COPY[activeTab] || NOTIFICATION_EMPTY_COPY.all;

    return (
        <div className="space-y-6">
            {/* 统计卡片 */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((stat, index) => (
                    <div
                        key={index}
                        className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow duration-200"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                                <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
                            </div>
                            <div className="p-3 bg-blue-50 rounded-lg">
                                <span className="text-blue-600 text-lg">{getIcon(stat.icon)}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* 快捷操作 */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {quickActions.map((action, index) => (
                        action && (
                            <div
                                key={index}
                                className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors duration-200 cursor-pointer"
                                onClick={() => handleQuickActionClick(action.link)}
                            >
                                <div className="flex items-start space-x-3">
                                    <div className="p-2 bg-blue-100 rounded-lg">
                                        <span className="text-blue-600 text-lg">{getIcon(action.icon)}</span>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="font-medium text-gray-900">{action.title}</h3>
                                        <p className="text-sm text-gray-500 mt-1">{action.description}</p>
                                    </div>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-400" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M10.293 5.293a1 1 0 011.414 0l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414-1.414L12.586 11H5a1 1 0 110-2h7.586l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                        )
                    ))}
                </div>
            </div>

            <ExtensionSlot name="dashboard:widgets:create" />

            {/* 通知 */}
            <div className="notification-container bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="notification-title text-lg font-semibold text-gray-900">通知</h2>

                    <div className="flex items-center gap-5">
                        {NOTIFICATION_TABS.map(tab => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`notification-tab ${activeTab === tab.key ? 'notification-tab-active' : ''}`}
                            >
                                {tab.label}
                                {counts[tab.key] != null && (
                                    <span className="notification-tab-count">{counts[tab.key]}</span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {loading ? (
                    <div className="notification-list">
                        {[0, 1, 2].map(i => (
                            <div key={i} className="flex items-start gap-3 px-2 py-3.5">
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
                ) : notifications.length === 0 ? (
                    <div className="flex flex-col items-center text-center py-8">
                        <div className="notification-empty-icon w-11 h-11 rounded-full flex items-center justify-center mb-3">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                            </svg>
                        </div>
                        <p className="text-sm font-medium text-gray-700">{emptyCopy.title}</p>
                        <p className="text-xs text-gray-400 mt-1 mb-3.5">{emptyCopy.desc}</p>
                        <button
                            onClick={() => {
                                setPageNum(1);
                                loadNotifications(1, false);
                            }}
                            className="px-3.5 py-1.5 text-[13px] rounded-md border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 transition-colors duration-150"
                        >
                            刷新
                        </button>
                    </div>
                ) : (
                    <div className="max-h-[420px] overflow-y-auto hide-scrollbar">
                        <div className="notification-list">
                            {notifications.map((notification) => (
                                <div
                                    key={notification.id}
                                    className={`notification-item group flex items-start gap-3 rounded-md px-2 py-3.5 transition-colors duration-200 ${
                                        notification.read ? 'notification-item-read' : 'notification-item-unread'
                                    }`}
                                >
                                    <div className="flex w-2 justify-center pt-1.5 shrink-0">
                                        <span className="notification-dot" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="notification-item-title">{notification.title}</h4>
                                        <p className="notification-item-content">{notification.content}</p>
                                        <div className="mt-1.5 flex items-center gap-2.5">
                                            <time className="notification-time">{notification.time}</time>
                                            <span className="notification-sep" aria-hidden="true"></span>
                                            <span className="notification-actions inline-flex items-center gap-2.5 opacity-0 max-md:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150">
                                                {!notification.read && (
                                                    <button
                                                        onClick={() => handleMarkAsRead(notification.id)}
                                                        className="notification-btn-read"
                                                    >
                                                        标为已读
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleDeleteNotification(notification.id)}
                                                    className="notification-btn-delete"
                                                >
                                                    删除
                                                </button>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div ref={observerTarget} className="notification-footer text-center text-xs text-gray-400 pt-3.5 pb-1 mt-1.5">
                            {loadingMore && <span>加载更多...</span>}
                            {!hasMore && notifications.length > 0 && (
                                <span className="notification-no-more">没有更多通知了</span>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}