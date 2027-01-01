package xyz.lingview.dimstack.service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import xyz.lingview.dimstack.domain.SystematicNotification;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Consumer;

@Slf4j
@Service
public class NotificationStreamService {

    private static final long EMITTER_TIMEOUT = 10L * 60 * 1000;
    private static final long HEARTBEAT_INTERVAL = 25000L;
    private static final int MAX_EMITTERS_PER_USER = 5;
    private static final int MAX_TOTAL_EMITTERS = 1000;

    private final Map<String, Set<SseEmitter>> emitters = new ConcurrentHashMap<>();
    private final AtomicInteger totalEmitters = new AtomicInteger();
    private final ScheduledExecutorService heartbeatScheduler = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread thread = new Thread(r, "notification-sse-heartbeat");
        thread.setDaemon(true);
        return thread;
    });

    @PostConstruct
    public void startHeartbeat() {
        heartbeatScheduler.scheduleAtFixedRate(
                this::heartbeat, HEARTBEAT_INTERVAL, HEARTBEAT_INTERVAL, TimeUnit.MILLISECONDS);
    }

    @PreDestroy
    public void shutdown() {
        heartbeatScheduler.shutdownNow();
        emitters.forEach((uuid, set) -> {
            for (SseEmitter emitter : set) {
                try {
                    emitter.complete();
                } catch (Exception ignored) {
                }
            }
        });
        emitters.clear();
        totalEmitters.set(0);
    }

    public boolean canAcceptConnection() {
        return totalEmitters.get() < MAX_TOTAL_EMITTERS;
    }

    public SseEmitter subscribe(String uuid) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT);
        Set<SseEmitter> userEmitters = emitters.computeIfAbsent(uuid, key -> new CopyOnWriteArraySet<>());
        synchronized (userEmitters) {
            while (userEmitters.size() >= MAX_EMITTERS_PER_USER) {
                SseEmitter oldest = userEmitters.iterator().next();
                removeEmitter(uuid, oldest);
                try {
                    oldest.complete();
                } catch (Exception ignored) {
                }
            }
            userEmitters.add(emitter);
            totalEmitters.incrementAndGet();
        }
        emitter.onCompletion(() -> removeEmitter(uuid, emitter));
        emitter.onTimeout(() -> {
            removeEmitter(uuid, emitter);
            emitter.complete();
        });
        emitter.onError(error -> removeEmitter(uuid, emitter));
        send(uuid, emitter, SseEmitter.event().comment("connected"));
        return emitter;
    }

    public void disconnect(String uuid) {
        Set<SseEmitter> set = emitters.remove(uuid);
        if (set == null || set.isEmpty()) {
            return;
        }
        int removed = 0;
        for (SseEmitter emitter : set) {
            try {
                emitter.complete();
            } catch (Exception ignored) {
            }
            removed++;
        }
        totalEmitters.addAndGet(-removed);
    }

    public void pushNotification(String uuid, SystematicNotification notification) {
        broadcast(uuid, emitter -> send(uuid, emitter,
                SseEmitter.event().name("notification").data(notification)));
    }

    public void pushRead(String uuid, Integer id) {
        broadcast(uuid, emitter -> send(uuid, emitter,
                SseEmitter.event().name("notification-read").data(Map.of("id", id))));
    }

    public void pushDelete(String uuid, Integer id) {
        broadcast(uuid, emitter -> send(uuid, emitter,
                SseEmitter.event().name("notification-delete").data(Map.of("id", id))));
    }

    private void heartbeat() {
        emitters.forEach((uuid, set) -> {
            for (SseEmitter emitter : set) {
                send(uuid, emitter, SseEmitter.event().comment("ping"));
            }
        });
    }

    private void broadcast(String uuid, Consumer<SseEmitter> sender) {
        Set<SseEmitter> set = emitters.get(uuid);
        if (set == null || set.isEmpty()) {
            return;
        }
        for (SseEmitter emitter : set) {
            sender.accept(emitter);
        }
    }

    private void send(String uuid, SseEmitter emitter, SseEmitter.SseEventBuilder event) {
        try {
            synchronized (emitter) {
                emitter.send(event);
            }
        } catch (Exception e) {
            log.debug("通知推送失败，移除连接: {}", e.getMessage());
            removeEmitter(uuid, emitter);
        }
    }

    private void removeEmitter(String uuid, SseEmitter emitter) {
        Set<SseEmitter> set = emitters.get(uuid);
        if (set == null) {
            return;
        }
        if (set.remove(emitter)) {
            totalEmitters.decrementAndGet();
            if (set.isEmpty()) {
                emitters.remove(uuid, set);
            }
        }
    }
}
