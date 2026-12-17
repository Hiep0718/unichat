package com.unichat.core.communitychat.service;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.unichat.core.common.error.NotFoundError;
import com.unichat.core.communitychat.api.NotificationDetails;
import com.unichat.core.communitychat.api.NotificationResponse;
import com.unichat.core.communitychat.domain.Notification;
import com.unichat.core.communitychat.domain.NotificationRepository;

@Service
@Transactional(readOnly = true)
public class NotificationService {

    private final NotificationRepository notificationRepository;

    private final NotificationDetailsLoader detailsLoader;

    /**
     * @param notificationRepository stored notifications
     * @param detailsLoader          who and what they are about
     */
    public NotificationService(NotificationRepository notificationRepository,
                               NotificationDetailsLoader detailsLoader) {
        this.notificationRepository = notificationRepository;
        this.detailsLoader = detailsLoader;
    }

    /**
     * A user's newest notifications.
     *
     * @param userId owner
     * @param limit  how many at most, one or more
     * @return newest first
     */
    public List<NotificationResponse> getRecentNotifications(UUID userId, int limit) {
        List<Notification> recent = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, limit));
        Map<UUID, NotificationDetails> details = detailsLoader.load(userId, recent);
        return recent.stream()
                .map(notification -> NotificationResponse.from(notification,
                        details.getOrDefault(notification.getId(), NotificationDetails.UNAVAILABLE)))
                .toList();
    }

    public long getUnreadCount(UUID userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    @Transactional
    public void markAsRead(UUID notificationId, UUID userId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new NotFoundError("Thông báo không tồn tại"));
        
        // Security check: Only the owner can mark it as read
        if (notification.getUserId().equals(userId)) {
            notification.setRead(true);
            notificationRepository.save(notification);
        }
    }
    
    @Transactional
    public void markAllAsRead(UUID userId) {
        List<Notification> unread = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 100))
                .stream()
                .filter(n -> !n.isRead())
                .collect(Collectors.toList());
                
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
    }
}
