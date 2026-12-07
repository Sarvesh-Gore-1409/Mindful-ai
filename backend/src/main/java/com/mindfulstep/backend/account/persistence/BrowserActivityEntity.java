package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "browser_activity",
    uniqueConstraints = @UniqueConstraint(name = "uk_browser_activity_user_entry", columnNames = {"user_id", "entry_uuid"})
)
public class BrowserActivityEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "entry_uuid", nullable = false, length = 64)
    private String entryUuid;

    @Column(name = "domain_or_app", nullable = false, length = 120)
    private String domainOrApp;

    @Column(name = "category", nullable = false, length = 30)
    private String category;

    @Column(name = "activity_date", nullable = false)
    private LocalDate activityDate;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Column(name = "source", nullable = false, length = 20)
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
    public String getEntryUuid() { return entryUuid; }
    public void setEntryUuid(String entryUuid) { this.entryUuid = entryUuid; }
    public String getDomainOrApp() { return domainOrApp; }
    public void setDomainOrApp(String domainOrApp) { this.domainOrApp = domainOrApp; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public LocalDate getActivityDate() { return activityDate; }
    public void setActivityDate(LocalDate activityDate) { this.activityDate = activityDate; }
    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }
}
