package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
    name = "game_result",
    uniqueConstraints = @UniqueConstraint(name = "uk_game_result_user_game", columnNames = {"user_id", "game_name"})
)
public class GameResultEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "game_name", nullable = false, length = 60)
    private String gameName;

    @Column(name = "played_count", nullable = false)
    private int playedCount;

    @Column(name = "best_score", nullable = false)
    private int bestScore;

    @Column(name = "last_round_at")
    private Instant lastRoundAt;

    @Column(name = "last_round_day")
    private LocalDate lastRoundDay;

    @Column(name = "last_score")
    private Integer lastScore;

    @Column(name = "last_correct")
    private Integer lastCorrect;

    @Column(name = "last_answered")
    private Integer lastAnswered;

    @Column(name = "last_xp")
    private Integer lastXp;

    @Column(name = "concepts_text", length = 1000)
    private String conceptsText;

    @Column(name = "missed_text", length = 1000)
    private String missedText;

    @Column(name = "days_text", length = 1000)
    private String daysText;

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
    public String getGameName() { return gameName; }
    public void setGameName(String gameName) { this.gameName = gameName; }
    public int getPlayedCount() { return playedCount; }
    public void setPlayedCount(int playedCount) { this.playedCount = playedCount; }
    public int getBestScore() { return bestScore; }
    public void setBestScore(int bestScore) { this.bestScore = bestScore; }
    public Instant getLastRoundAt() { return lastRoundAt; }
    public void setLastRoundAt(Instant lastRoundAt) { this.lastRoundAt = lastRoundAt; }
    public LocalDate getLastRoundDay() { return lastRoundDay; }
    public void setLastRoundDay(LocalDate lastRoundDay) { this.lastRoundDay = lastRoundDay; }
    public Integer getLastScore() { return lastScore; }
    public void setLastScore(Integer lastScore) { this.lastScore = lastScore; }
    public Integer getLastCorrect() { return lastCorrect; }
    public void setLastCorrect(Integer lastCorrect) { this.lastCorrect = lastCorrect; }
    public Integer getLastAnswered() { return lastAnswered; }
    public void setLastAnswered(Integer lastAnswered) { this.lastAnswered = lastAnswered; }
    public Integer getLastXp() { return lastXp; }
    public void setLastXp(Integer lastXp) { this.lastXp = lastXp; }
    public String getConceptsText() { return conceptsText; }
    public void setConceptsText(String conceptsText) { this.conceptsText = conceptsText; }
    public String getMissedText() { return missedText; }
    public void setMissedText(String missedText) { this.missedText = missedText; }
    public String getDaysText() { return daysText; }
    public void setDaysText(String daysText) { this.daysText = daysText; }
}
