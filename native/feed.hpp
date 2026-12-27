#pragma once

#include "assets.hpp"
#include <algorithm>
#include <cmath>
#include <string>
#ifdef _WIN32
#include <winsqlite/winsqlite3.h>
#else
#include <sqlite3.h>
#endif

namespace summit {
struct Metrics {
    int cpu = -1;
    int memory = -1;
    int gpu = -1;
};

inline int percent(double used, double total) {
    if (total <= 0 || !std::isfinite(used)) return -1;
    return static_cast<int>(std::lround(std::clamp(used / total, 0., 1.) * 100));
}

// Read-only, short-lived connection. Return a JSON null for an unavailable
// feed, and an empty JSON array for a reachable database with no active work.
inline std::string rows(const std::string &path, bool hideNames) {
    sqlite3 *db = nullptr;
    sqlite3_stmt *stmt = nullptr;
    std::string output = "null";
    if (sqlite3_open_v2(path.c_str(), &db, SQLITE_OPEN_READONLY, nullptr) == SQLITE_OK) {
        sqlite3_busy_timeout(db, 100);
        if (sqlite3_prepare_v2(db, query, -1, &stmt, nullptr) == SQLITE_OK &&
            sqlite3_bind_int(stmt, 1, hideNames ? 1 : 0) == SQLITE_OK &&
            sqlite3_step(stmt) == SQLITE_ROW) {
            const auto *data = sqlite3_column_text(stmt, 0);
            if (data) output.assign(reinterpret_cast<const char *>(data));
        }
    }
    if (stmt) sqlite3_finalize(stmt);
    if (db) sqlite3_close(db);
    return output;
}

inline std::string value(int reading) {
    return reading < 0 || reading > 100 ? "null" : std::to_string(reading);
}

inline std::string scene(bool flight) {
    return flight ? "\"scene\":\"flight\"" : "\"scene\":\"classic\"";
}

inline std::string demo(bool flight) {
    return "{" + scene(flight) + ",\"demo\":true}";
}

inline std::string sample(const std::string &path, bool hideNames, Metrics metrics, bool flight) {
    return "{" + scene(flight) + ",\"private\":" + (hideNames ? "true" : "false") +
        ",\"rows\":" + rows(path, hideNames) + ",\"metrics\":[" + value(metrics.cpu) +
        "," + value(metrics.memory) + "," + value(metrics.gpu) + "]}";
}
} // namespace summit
