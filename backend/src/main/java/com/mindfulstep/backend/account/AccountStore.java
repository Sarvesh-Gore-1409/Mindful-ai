package com.mindfulstep.backend.account;

import java.util.Optional;
import tools.jackson.databind.JsonNode;

public interface AccountStore {
    record Account(String email, String name, String passwordHash, String experience, JsonNode workspace, long authVersion) {
        @Override public String toString() { return "Account[redacted]"; }
    }

    boolean available();
    Optional<Account> find(String email);
    long authVersion(String email);
    Optional<Account> findUniqueName(String name, String experience);
    Account create(String email, String name, String passwordHash, String experience);
    void save(String email, String section, JsonNode value);
}
