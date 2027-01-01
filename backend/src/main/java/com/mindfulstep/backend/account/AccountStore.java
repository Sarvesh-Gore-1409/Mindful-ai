package com.mindfulstep.backend.account;

import java.util.Optional;
import tools.jackson.databind.JsonNode;

public interface AccountStore {
    enum Role { USER, ADMIN }

    record Account(String email, String name, String passwordHash, String experience, JsonNode workspace,
                   long authVersion, Role role, boolean shareWithAi, long privacyVersion, long id) {
        public Account(String email, String name, String passwordHash, String experience, JsonNode workspace,
                       long authVersion, Role role, boolean shareWithAi, long privacyVersion) {
            this(email, name, passwordHash, experience, workspace, authVersion, role, shareWithAi, privacyVersion, 0);
        }
        public Account(String email, String name, String passwordHash, String experience, JsonNode workspace, long authVersion) {
            this(email, name, passwordHash, experience, workspace, authVersion, Role.USER, false, 0);
        }
        @Override public String toString() { return "Account[redacted]"; }
    }
    record Session(long id, long version, Role role) implements java.io.Serializable {}

    boolean available();
    Optional<Account> find(String email);
    long authVersion(String email);
    default Optional<Session> session(String email) {
        return find(email).map(account -> new Session(account.id(), account.authVersion(), account.role()));
    }
    Optional<Account> findUniqueName(String name, String experience);
    Account create(String email, String name, String passwordHash, String experience);
    void save(String email, String section, JsonNode value);

    default void savePrivateWorkspace(String email, String section, JsonNode value, Long privacyVersion) {
        save(email, section, value);
    }
}
