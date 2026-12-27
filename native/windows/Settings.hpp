#pragma once

#include <windows.h>
#include <shlobj.h>
#include <filesystem>
#include <stdexcept>
#include <string>
#include <vector>

namespace settings {
namespace fs = std::filesystem;
constexpr auto preferences = L"Software\\SummitScreensaver";
constexpr auto desktop = L"Control Panel\\Desktop";
constexpr auto saver = L"SCRNSAVE.EXE";

inline fs::path folder(REFKNOWNFOLDERID id) {
    PWSTR raw = nullptr;
    if (FAILED(SHGetKnownFolderPath(id, 0, nullptr, &raw))) throw std::runtime_error("Known folder unavailable");
    fs::path path(raw);
    CoTaskMemFree(raw);
    return path;
}

inline fs::path installation() {
    return folder(FOLDERID_LocalAppData) / L"Summit" / L"Summit.scr";
}

inline std::wstring stringValue(LPCWSTR key, LPCWSTR name) {
    DWORD bytes = 0;
    auto status = RegGetValueW(HKEY_CURRENT_USER, key, name, RRF_RT_REG_SZ, nullptr, nullptr, &bytes);
    if (status == ERROR_FILE_NOT_FOUND) return {};
    if (status != ERROR_SUCCESS) throw std::runtime_error("Cannot read setting");
    std::vector<WCHAR> buffer(bytes / sizeof(WCHAR) + 1);
    if (RegGetValueW(HKEY_CURRENT_USER, key, name, RRF_RT_REG_SZ, nullptr, buffer.data(), &bytes)
        != ERROR_SUCCESS) throw std::runtime_error("Cannot read setting");
    return buffer.data();
}

inline bool save(LPCWSTR key, LPCWSTR name, const std::wstring &value) {
    return RegSetKeyValueW(HKEY_CURRENT_USER, key, name, REG_SZ, value.c_str(),
                           DWORD((value.size() + 1) * sizeof(WCHAR))) == ERROR_SUCCESS;
}

inline bool hidden() { return stringValue(preferences, L"HideNames") == L"1"; }
inline bool flight() { return stringValue(preferences, L"Scene") != L"classic"; }
inline bool installed() { return stringValue(preferences, L"InstalledPath") == installation().native(); }

inline bool setActive(bool active) {
    return SystemParametersInfoW(SPI_SETSCREENSAVEACTIVE, active, nullptr,
                                 SPIF_UPDATEINIFILE | SPIF_SENDCHANGE);
}

// Restore only while Summit is still selected. Honor a later choice in Windows.
inline bool restore() {
    if (_wcsicmp(stringValue(desktop, saver).c_str(), installation().c_str()) != 0) return true;
    const auto previous = stringValue(preferences, L"PreviousSaver");
    if (previous.empty()) {
        if (RegDeleteKeyValueW(HKEY_CURRENT_USER, desktop, saver) != ERROR_SUCCESS) return false;
    } else if (!save(desktop, saver, previous)) return false;
    return setActive(stringValue(preferences, L"PreviousActive") == L"1");
}

inline bool install() {
    const auto destination = installation();
    const bool ours = installed();
    if (!ours && fs::exists(destination)) return false;
    WCHAR module[32768]{};
    if (!GetModuleFileNameW(nullptr, module, DWORD(std::size(module)))) return false;
    if (_wcsicmp(module, destination.c_str()) == 0) return false;
    fs::create_directories(destination.parent_path());
    const auto selected = stringValue(desktop, saver);
    if (_wcsicmp(selected.c_str(), destination.c_str()) != 0) {
        BOOL active = FALSE;
        if (!SystemParametersInfoW(SPI_GETSCREENSAVEACTIVE, 0, &active, 0) ||
            !save(preferences, L"PreviousSaver", selected) ||
            !save(preferences, L"PreviousActive", active ? L"1" : L"0")) return false;
    }
    const auto staging = destination.wstring() + L"." + std::to_wstring(GetCurrentProcessId()) + L".new";
    if (!CopyFileW(module, staging.c_str(), TRUE)) return false;
    if (!MoveFileExW(staging.c_str(), destination.c_str(), ours ? MOVEFILE_REPLACE_EXISTING : 0)) {
        DeleteFileW(staging.c_str());
        return false;
    }
    if (!save(preferences, L"InstalledPath", destination.native())) {
        if (!ours) DeleteFileW(destination.c_str());
        return false;
    }
    if (!save(desktop, saver, destination.native()) || !setActive(true)) {
        restore();
        return false;
    }
    return true;
}

inline bool uninstall() {
    if (!installed()) return true;
    if (!restore()) return false;
    const auto path = installation();
    if (fs::exists(path) && !DeleteFileW(path.c_str())) return false;
    for (auto name : {L"InstalledPath", L"PreviousSaver", L"PreviousActive"})
        RegDeleteKeyValueW(HKEY_CURRENT_USER, preferences, name);
    return true;
}
} // namespace settings
