package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_consent")
public class UserConsentEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "consent_granted", nullable = false)
    private boolean consentGranted;

    @Column(name = "tracking_paused", nullable = false)
    private boolean trackingPaused = true;

    @Column(name = "excluded_domains_text", columnDefinition = "TEXT")
    private String excludedDomainsText;

    @Column(name = "activity_allowed_since")
    private Instant activityAllowedSince;

    @Column(name = "activity_deleted_through")
    private Instant activityDeletedThrough;

    @Column(name = "terms_accepted_at", nullable = false)
    private Instant termsAcceptedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        if (this.termsAcceptedAt == null) this.termsAcceptedAt = now;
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
    public boolean isConsentGranted() { return consentGranted; }
    public void setConsentGranted(boolean consentGranted) { this.consentGranted = consentGranted; }
    public boolean isTrackingPaused() { return trackingPaused; }
    public void setTrackingPaused(boolean trackingPaused) { this.trackingPaused = trackingPaused; }
    public String getExcludedDomainsText() { return excludedDomainsText; }
    public void setExcludedDomainsText(String excludedDomainsText) { this.excludedDomainsText = excludedDomainsText; }
    public Instant getActivityAllowedSince() { return activityAllowedSince; }
    public void setActivityAllowedSince(Instant value) { this.activityAllowedSince = value; }
    public Instant getActivityDeletedThrough() { return activityDeletedThrough; }
    public void setActivityDeletedThrough(Instant value) { this.activityDeletedThrough = value; }
    public Instant getTermsAcceptedAt() { return termsAcceptedAt; }
    public void setTermsAcceptedAt(Instant termsAcceptedAt) { this.termsAcceptedAt = termsAcceptedAt; }
}
