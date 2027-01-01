package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "xp_transaction",
    uniqueConstraints = @UniqueConstraint(name = "uk_xp_transaction_user_event", columnNames = {"user_id", "event_key"})
)
public class XpTransactionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "event_key", nullable = false, length = 100)
    private String eventKey;

    @Column(name = "event_type", nullable = false, length = 30)
    private String eventType;

    @Column(name = "xp_amount", nullable = false)
    private int xpAmount;

    @Column(name = "awarded_date")
    private LocalDate awardedDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getEventKey() { return eventKey; }
    public void setEventKey(String eventKey) { this.eventKey = eventKey; }
    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }
    public int getXpAmount() { return xpAmount; }
    public void setXpAmount(int xpAmount) { this.xpAmount = xpAmount; }
    public LocalDate getAwardedDate() { return awardedDate; }
    public void setAwardedDate(LocalDate awardedDate) { this.awardedDate = awardedDate; }
}
