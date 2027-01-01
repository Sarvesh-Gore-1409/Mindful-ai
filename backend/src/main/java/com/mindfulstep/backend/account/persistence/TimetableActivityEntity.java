package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "timetable_activity",
    uniqueConstraints = @UniqueConstraint(name = "uk_timetable_activity_user_entry", columnNames = {"user_id", "entry_key"})
)
public class TimetableActivityEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "entry_key", nullable = false, length = 160)
    private String entryKey;

    @Column(name = "day_of_week", nullable = false)
    private int dayOfWeek;

    @Column(name = "activity_date")
    private LocalDate activityDate;

    @Column(name = "start_time", nullable = false, length = 5)
    private String startTime;

    @Column(name = "end_time", nullable = false, length = 5)
    private String endTime;

    @Column(name = "label", nullable = false, length = 120)
    private String label;

    @Column(name = "kind", nullable = false, length = 20)
    private String kind;

    @Column(name = "category", length = 20)
    private String category;

    @Column(name = "completion_status", nullable = false, length = 20)
    private String completionStatus = "scheduled";

    @Column(name = "concept_id", length = 64)
    private String conceptId;

    @Column(name = "concept_title", length = 120)
    private String conceptTitle;

    @Column(name = "resource_title", length = 160)
    private String resourceTitle;

    @Column(name = "resource_url", length = 300)
    private String resourceUrl;

    @Column(name = "resource_provider", length = 80)
    private String resourceProvider;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public String getConceptId() { return conceptId; }
    public void setConceptId(String conceptId) { this.conceptId = conceptId; }
    public String getConceptTitle() { return conceptTitle; }
    public void setConceptTitle(String conceptTitle) { this.conceptTitle = conceptTitle; }
    public String getResourceTitle() { return resourceTitle; }
    public void setResourceTitle(String resourceTitle) { this.resourceTitle = resourceTitle; }
    public String getResourceUrl() { return resourceUrl; }
    public void setResourceUrl(String resourceUrl) { this.resourceUrl = resourceUrl; }
    public String getResourceProvider() { return resourceProvider; }
    public void setResourceProvider(String resourceProvider) { this.resourceProvider = resourceProvider; }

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
    public String getEntryKey() { return entryKey; }
    public void setEntryKey(String entryKey) { this.entryKey = entryKey; }
    public int getDayOfWeek() { return dayOfWeek; }
    public void setDayOfWeek(int dayOfWeek) { this.dayOfWeek = dayOfWeek; }
    public LocalDate getActivityDate() { return activityDate; }
    public void setActivityDate(LocalDate activityDate) { this.activityDate = activityDate; }
    public String getStartTime() { return startTime; }
    public void setStartTime(String startTime) { this.startTime = startTime; }
    public String getEndTime() { return endTime; }
    public void setEndTime(String endTime) { this.endTime = endTime; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getCompletionStatus() { return completionStatus; }
    public void setCompletionStatus(String completionStatus) { this.completionStatus = completionStatus; }
}
