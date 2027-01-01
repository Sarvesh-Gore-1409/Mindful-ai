package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "daily_usage_summary",
    uniqueConstraints = @UniqueConstraint(name = "uk_daily_usage_user_date", columnNames = {"user_id", "summary_date"})
)
public class DailyUsageSummaryEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "summary_date", nullable = false)
    private LocalDate summaryDate;

    @Column(name = "estimated_minutes", nullable = false)
    private int estimatedMinutes;

    @Column(name = "phone_minutes", nullable = false)
    private int phoneMinutes;

    @Column(name = "social_minutes", nullable = false)
    private int socialMinutes;

    @Column(name = "learning_minutes", nullable = false)
    private int learningMinutes;

    @Column(name = "source", nullable = false, length = 30)
    private String source = "manual";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public LocalDate getSummaryDate() { return summaryDate; }
    public void setSummaryDate(LocalDate summaryDate) { this.summaryDate = summaryDate; }
    public int getEstimatedMinutes() { return estimatedMinutes; }
    public void setEstimatedMinutes(int estimatedMinutes) { this.estimatedMinutes = estimatedMinutes; }
    public int getPhoneMinutes() { return phoneMinutes; }
    public void setPhoneMinutes(int phoneMinutes) { this.phoneMinutes = phoneMinutes; }
    public int getSocialMinutes() { return socialMinutes; }
    public void setSocialMinutes(int socialMinutes) { this.socialMinutes = socialMinutes; }
    public int getLearningMinutes() { return learningMinutes; }
    public void setLearningMinutes(int learningMinutes) { this.learningMinutes = learningMinutes; }
    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }
}
