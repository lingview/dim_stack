let eventSource = null;
let refCount = 0;
const listeners = new Set();

const parse = (raw) => {
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
};

const dispatch = (event, payload) => {
    listeners.forEach((listener) => {
        try {
            listener(event, payload);
        } catch (error) {
            console.error('处理通知事件失败:', error);
        }
    });
};

export const mapNotification = (item) => ({
    id: item.id,
    title: item.type || '系统通知',
    content: item.content,
    time: item.create_time || '未知时间',
    read: item.status === 1,
});

export function subscribeNotifications(listener) {
    listeners.add(listener);
    refCount += 1;

    if (!eventSource && typeof EventSource !== 'undefined') {
        eventSource = new EventSource('/api/notifications/stream');
        eventSource.addEventListener('notification', (e) => dispatch('notification', parse(e.data)));
        eventSource.addEventListener('notification-read', (e) => dispatch('notification-read', parse(e.data)));
        eventSource.addEventListener('notification-delete', (e) => dispatch('notification-delete', parse(e.data)));
    }

    return () => {
        listeners.delete(listener);
        refCount = Math.max(0, refCount - 1);
        if (refCount === 0 && eventSource) {
            eventSource.close();
            eventSource = null;
        }
    };
}
