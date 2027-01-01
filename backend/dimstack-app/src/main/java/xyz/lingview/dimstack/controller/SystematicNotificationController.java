package xyz.lingview.dimstack.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import xyz.lingview.dimstack.common.ApiResponse;
import xyz.lingview.dimstack.domain.SystematicNotification;
import xyz.lingview.dimstack.dto.request.PageResult;
import xyz.lingview.dimstack.service.CurrentUserService;
import xyz.lingview.dimstack.service.NotificationService;
import xyz.lingview.dimstack.service.NotificationStreamService;
import xyz.lingview.dimstack.service.UserService;

import jakarta.servlet.http.HttpServletResponse;

/**
 * @Author: lingview
 * @Date: 2026/01/31 12:52:01
 * @Description: 系统通知控制器
 * @Version: 1.0
 */
@Slf4j
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class SystematicNotificationController {

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private UserService userService;

    @Autowired
    private CurrentUserService currentUserService;

    @Autowired
    private NotificationStreamService notificationStreamService;

    @GetMapping(value = "/notifications/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamNotifications(HttpServletResponse response) {
        String uuid = currentUserService.getCurrentUserUuid();
        if (uuid == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "未登录或用户不存在");
        }
        if (!notificationStreamService.canAcceptConnection()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "通知连接数已达上限");
        }
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-cache");
        response.setHeader("X-Accel-Buffering", "no");
        return notificationStreamService.subscribe(uuid);
    }

    @GetMapping("/getsystematicNotification")
    public ApiResponse<PageResult<SystematicNotification>> getSystematicNotification(
            @RequestParam(defaultValue = "1") int pageNum,
            @RequestParam(defaultValue = "10") int pageSize) {
        try {
            String username = currentUserService.getCurrentUsername();

            String uuid = userService.getUserUUID(username);
            PageResult<SystematicNotification> notifications =
                notificationService.getSystematicNotifications(uuid, pageNum, pageSize);
            return ApiResponse.success(notifications);
        } catch (Exception e) {
            log.error("获取系统通知失败", e);
            return ApiResponse.error(500, "获取系统通知失败");
        }
    }

    @GetMapping("/getReadNotifications")
    public ApiResponse<PageResult<SystematicNotification>> getReadNotifications(
            @RequestParam(defaultValue = "1") int pageNum,
            @RequestParam(defaultValue = "10") int pageSize) {
        try {
            String username = currentUserService.getCurrentUsername();

            String uuid = userService.getUserUUID(username);
            PageResult<SystematicNotification> notifications =
                notificationService.getReadNotifications(uuid, pageNum, pageSize);
            return ApiResponse.success(notifications);
        } catch (Exception e) {
            log.error("获取已读通知失败", e);
            return ApiResponse.error(500, "获取已读通知失败");
        }
    }

    @GetMapping("/getUnreadNotifications")
    public ApiResponse<PageResult<SystematicNotification>> getUnreadNotifications(
            @RequestParam(defaultValue = "1") int pageNum,
            @RequestParam(defaultValue = "10") int pageSize) {
        try {
            String username = currentUserService.getCurrentUsername();

            String uuid = userService.getUserUUID(username);
            PageResult<SystematicNotification> notifications =
                notificationService.getUnreadNotifications(uuid, pageNum, pageSize);
            return ApiResponse.success(notifications);
        } catch (Exception e) {
            log.error("获取未读通知失败", e);
            return ApiResponse.error(500, "获取未读通知失败");
        }
    }

    @PostMapping("/readSystematicNotification")
    public ApiResponse<Void> readSystematicNotification(
            @RequestParam Integer id) {
        try {
            String username = currentUserService.getCurrentUsername();

            String uuid = userService.getUserUUID(username);
            boolean success = notificationService.updateNotificationStatus(id, uuid);
            if (success) {
                return ApiResponse.success("操作成功");
            } else {
                return ApiResponse.error(400, "操作失败或无权限");
            }
        } catch (Exception e) {
            log.error("设置通知为已读失败", e);
            return ApiResponse.error(500, "设置通知为已读失败");
        }
    }

    @PostMapping("/deleteSystematicNotification")
    public ApiResponse<Void> deleteSystematicNotification(
            @RequestParam Integer id) {
        try {
            String username = currentUserService.getCurrentUsername();

            String uuid = userService.getUserUUID(username);
            boolean success = notificationService.deleteSystematicNotification(id, uuid);
            if (success) {
                return ApiResponse.success("删除成功");
            } else {
                return ApiResponse.error(400, "删除失败或无权限");
            }
        } catch (Exception e) {
            log.error("删除通知失败", e);
            return ApiResponse.error(500, "删除通知失败");
        }
    }
}