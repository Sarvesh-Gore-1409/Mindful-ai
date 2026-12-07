package com.mindfulstep.backend.account.persistence;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_profile")
public class UserProfileEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "cohort", nullable = false, length = 20)
    private String cohort = "student";

    @Column(name = "experience", nullable = false, length = 20)
    private String experience;

    @Column(name = "target", nullable = false, length = 240)
    private String target = "";

    @Column(name = "goals", nullable = false, length = 240)
    private String goals = "";

    @Column(name = "skills", nullable = false, length = 240)
    private String skills = "";

    @Column(name = "interests_text", nullable = false, length = 500)
    private String interestsText = "";

    @Column(name = "work_status", nullable = false, length = 80)
    private String workStatus = "";

    @Column(name = "break_duration_minutes", nullable = false)
    private int breakDurationMinutes = 20;

    @Column(name = "focus_minutes", nullable = false)
    private int focusMinutes = 25;

    @Column(name = "preferred_hours", nullable = false, length = 80)
    private String preferredHours = "";

    @Column(name = "reduction_target_minutes", nullable = false)
    private int reductionTargetMinutes = 30;

    @Column(name = "offline_activity", nullable = false, length = 80)
    private String offlineActivity = "";

    @Column(name = "reminders_enabled", nullable = false)
    private boolean remindersEnabled;

    @Column(name = "distraction", length = 120)
    private String distraction;

    @Column(name = "hidden_modules_text", length = 500)
    private String hiddenModulesText;

    @Column(name = "appearance", nullable = false, length = 20)
    private String appearance = "peach";

    @Column(name = "pet_skin", nullable = false, length = 20)
    private String petSkin = "peach";

    @Column(name = "time_zone", nullable = false, length = 80)
    private String timeZone = "UTC";

    @Column(name = "wake_time", nullable = false, length = 5)
    private String wakeTime = "07:00";

    @Column(name = "sleep_time", nullable = false, length = 5)
    private String sleepTime = "22:30";

    @Column(name = "learning_target_minutes", nullable = false)
    private int learningTargetMinutes = 20;

    @Column(name = "recreation_target_minutes", nullable = false)
    private int recreationTargetMinutes = 30;

    @Column(name = "commute_minutes", nullable = false)
    private int commuteMinutes = 0;

    @Column(name = "preferred_period", nullable = false, length = 20)
    private String preferredPeriod = "afternoon";

    @Column(name = "estimated_daily_minutes")
    private Integer estimatedDailyMinutes;

    @Column(name = "journey_step", nullable = false)
    private int journeyStep = 0;

    @Column(name = "journey_paused", nullable = false)
    private boolean journeyPaused;

    @Column(name = "journey_approved", nullable = false)
    private boolean journeyApproved;

    @Column(name = "routine_cursor", length = 40)
    private String routineCursor;

    @Column(name = "routine_answers_text", columnDefinition = "TEXT")
    private String routineAnswersText;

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
    public String getCohort() { return cohort; }
    public void setCohort(String cohort) { this.cohort = cohort; }
    public String getExperience() { return experience; }
    public void setExperience(String experience) { this.experience = experience; }
    public String getTarget() { return target; }
    public void setTarget(String target) { this.target = target; }
    public String getGoals() { return goals; }
    public void setGoals(String goals) { this.goals = goals; }
    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }
    public String getInterestsText() { return interestsText; }
    public void setInterestsText(String interestsText) { this.interestsText = interestsText; }
    public String getWorkStatus() { return workStatus; }
    public void setWorkStatus(String workStatus) { this.workStatus = workStatus; }
    public int getBreakDurationMinutes() { return breakDurationMinutes; }
    public void setBreakDurationMinutes(int breakDurationMinutes) { this.breakDurationMinutes = breakDurationMinutes; }
    public int getFocusMinutes() { return focusMinutes; }
    public void setFocusMinutes(int focusMinutes) { this.focusMinutes = focusMinutes; }
    public String getPreferredHours() { return preferredHours; }
    public void setPreferredHours(String preferredHours) { this.preferredHours = preferredHours; }
    public int getReductionTargetMinutes() { return reductionTargetMinutes; }
    public void setReductionTargetMinutes(int reductionTargetMinutes) { this.reductionTargetMinutes = reductionTargetMinutes; }
    public String getOfflineActivity() { return offlineActivity; }
    public void setOfflineActivity(String offlineActivity) { this.offlineActivity = offlineActivity; }
    public boolean isRemindersEnabled() { return remindersEnabled; }
    public void setRemindersEnabled(boolean remindersEnabled) { this.remindersEnabled = remindersEnabled; }
    public String getDistraction() { return distraction; }
    public void setDistraction(String distraction) { this.distraction = distraction; }
    public String getHiddenModulesText() { return hiddenModulesText; }
    public void setHiddenModulesText(String hiddenModulesText) { this.hiddenModulesText = hiddenModulesText; }
    public String getAppearance() { return appearance; }
    public void setAppearance(String appearance) { this.appearance = appearance; }
    public String getPetSkin() { return petSkin; }
    public void setPetSkin(String petSkin) { this.petSkin = petSkin; }
    public String getTimeZone() { return timeZone; }
    public void setTimeZone(String timeZone) { this.timeZone = timeZone; }
    public String getWakeTime() { return wakeTime; }
    public void setWakeTime(String wakeTime) { this.wakeTime = wakeTime; }
    public String getSleepTime() { return sleepTime; }
    public void setSleepTime(String sleepTime) { this.sleepTime = sleepTime; }
    public int getLearningTargetMinutes() { return learningTargetMinutes; }
    public void setLearningTargetMinutes(int learningTargetMinutes) { this.learningTargetMinutes = learningTargetMinutes; }
    public int getRecreationTargetMinutes() { return recreationTargetMinutes; }
    public void setRecreationTargetMinutes(int recreationTargetMinutes) { this.recreationTargetMinutes = recreationTargetMinutes; }
    public int getCommuteMinutes() { return commuteMinutes; }
    public void setCommuteMinutes(int commuteMinutes) { this.commuteMinutes = commuteMinutes; }
    public String getPreferredPeriod() { return preferredPeriod; }
    public void setPreferredPeriod(String preferredPeriod) { this.preferredPeriod = preferredPeriod; }
    public Integer getEstimatedDailyMinutes() { return estimatedDailyMinutes; }
    public void setEstimatedDailyMinutes(Integer estimatedDailyMinutes) { this.estimatedDailyMinutes = estimatedDailyMinutes; }
    public int getJourneyStep() { return journeyStep; }
    public void setJourneyStep(int journeyStep) { this.journeyStep = journeyStep; }
    public boolean isJourneyPaused() { return journeyPaused; }
    public void setJourneyPaused(boolean journeyPaused) { this.journeyPaused = journeyPaused; }
    public boolean isJourneyApproved() { return journeyApproved; }
    public void setJourneyApproved(boolean journeyApproved) { this.journeyApproved = journeyApproved; }
    public String getRoutineCursor() { return routineCursor; }
    public void setRoutineCursor(String routineCursor) { this.routineCursor = routineCursor; }
    public String getRoutineAnswersText() { return routineAnswersText; }
    public void setRoutineAnswersText(String routineAnswersText) { this.routineAnswersText = routineAnswersText; }
}
