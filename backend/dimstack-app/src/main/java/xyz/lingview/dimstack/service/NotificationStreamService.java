package xyz.lingview.dimstack.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import xyz.lingview.dimstack.domain.SystematicNotification;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;
import java.util.function.Consumer;

@Slf4j
@Service
public class NotificationStreamService {

    private static final long EMITTER_TIMEOUT = 30L * 60 * 1000;
    private static final long HEARTBEAT_INTERVAL = 25000L;

    private final Map<String, Set<SseEmitter>> emitters = new ConcurrentHashMap<>();

    public SseEmitter subscribe(String uuid) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT);
        emitters.computeIfAbsent(uuid, key -> new CopyOnWriteArraySet<>()).add(emitter);
        emitter.onCompletion(() -> removeEmitter(uuid, emitter));
        emitter.onTimeout(() -> {
            removeEmitter(uuid, emitter);
            emitter.complete();
        });
        emitter.onError(error -> removeEmitter(uuid, emitter));
        send(uuid, emitter, SseEmitter.event().comment("connected"));
        return emitter;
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

    @Scheduled(fixedRate = HEARTBEAT_INTERVAL)
    public void heartbeat() {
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
        set.remove(emitter);
        if (set.isEmpty()) {
            emitters.remove(uuid, set);
        }
    }
}
