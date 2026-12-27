#pragma once

#include <windows.h>
#include <pdh.h>
#include <pdhmsg.h>
#include <map>
#include <vector>
#include "../feed.hpp"

namespace summit {
class Monitor {
    ULONGLONG lastIdle = 0, lastTotal = 0;
    PDH_HQUERY queryHandle = nullptr;
    PDH_HCOUNTER engines = nullptr;

    static ULONGLONG ticks(FILETIME time) {
        return (ULONGLONG(time.dwHighDateTime) << 32) | time.dwLowDateTime;
    }

    int cpu() {
        FILETIME idle, kernel, user;
        if (!GetSystemTimes(&idle, &kernel, &user)) return -1;
        const auto total = ticks(kernel) + ticks(user);
        const auto elapsed = total - lastTotal;
        const auto result = lastTotal ? percent(double(elapsed) - double(ticks(idle) - lastIdle), double(elapsed)) : -1;
        lastTotal = total;
        lastIdle = ticks(idle);
        return result;
    }

    static int memory() {
        MEMORYSTATUSEX state{sizeof(state)};
        if (!GlobalMemoryStatusEx(&state)) return -1;
        return percent(double(state.ullTotalPhys - state.ullAvailPhys), double(state.ullTotalPhys));
    }

    int gpu() {
        if (!engines || PdhCollectQueryData(queryHandle) != ERROR_SUCCESS) return -1;
        DWORD bytes = 0, count = 0;
        if (PdhGetFormattedCounterArrayW(engines, PDH_FMT_DOUBLE, &bytes, &count, nullptr)
            != PDH_MORE_DATA || bytes > 32 * 1024 * 1024) return -1;
        std::vector<BYTE> buffer(bytes);
        auto items = reinterpret_cast<PDH_FMT_COUNTERVALUE_ITEM_W *>(buffer.data());
        if (PdhGetFormattedCounterArrayW(engines, PDH_FMT_DOUBLE, &bytes, &count, items) != ERROR_SUCCESS)
            return -1;
        // A Windows counter represents one process on one hardware engine.
        // Sum by adapter/engine, then report the busiest engine across adapters.
        std::map<std::wstring, double> totals;
        int peak = -1;
        for (DWORD i = 0; i < count; ++i) {
            const auto &v = items[i].FmtValue;
            if (v.CStatus != PDH_CSTATUS_VALID_DATA && v.CStatus != PDH_CSTATUS_NEW_DATA) continue;
            const std::wstring name(items[i].szName);
            const auto luid = name.find(L"luid_");
            if (luid == std::wstring::npos) continue;
            const auto load = totals[name.substr(luid)] += v.doubleValue;
            peak = std::max(peak, percent(load, 100));
        }
        return peak;
    }

public:
    Monitor() {
        if (PdhOpenQueryW(nullptr, 0, &queryHandle) == ERROR_SUCCESS) {
            if (PdhAddEnglishCounterW(queryHandle, L"\\GPU Engine(*)\\Utilization Percentage", 0, &engines)
                != ERROR_SUCCESS) engines = nullptr;
        }
    }
    Monitor(const Monitor &) = delete;
    ~Monitor() { if (queryHandle) PdhCloseQuery(queryHandle); }
    Metrics read() { return {cpu(), memory(), gpu()}; }
};
} // namespace summit
