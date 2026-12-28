#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <wtsapi32.h>
#include <wrl.h>
#include <WebView2.h>
#include <memory>
#include <mutex>
#include <thread>
#include "Resources.h"
#include "Settings.hpp"
#include "Metrics.hpp"

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
namespace fs = std::filesystem;

static std::string databasePath() {
    const auto home = _wgetenv(L"T3CODE_HOME");
    const auto root = home && *home ? fs::path(home) : settings::folder(FOLDERID_Profile) / L".t3";
    return (root / L"userdata" / L"statev2.sqlite").u8string();
}

static std::wstring wide(const std::string &text) {
    const int size = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, text.data(), int(text.size()), nullptr, 0);
    std::wstring value(size, 0);
    if (size) MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, text.data(), int(text.size()), value.data(), size);
    return value;
}

static int diagnostics() {
    summit::Monitor monitor;
    monitor.read();
    Sleep(300);
    const auto metrics = monitor.read();
    const auto rows = summit::rows(databasePath(), true);
    const std::string status = rows == "null" ? "unavailable" : rows == "[]" ? "idle" : "active";
    const auto report = "{\"t3\":\"" + status + "\",\"cpu\":" + summit::value(metrics.cpu) +
        ",\"memory\":" + summit::value(metrics.memory) + ",\"gpu\":" + summit::value(metrics.gpu) + "}\n";
    DWORD written;
    WriteFile(GetStdHandle(STD_OUTPUT_HANDLE), report.data(), DWORD(report.size()), &written, nullptr);
    return 0;
}

static INT_PTR CALLBACK configure(HWND window, UINT message, WPARAM param, LPARAM) {
    auto refresh = [&] {
        const bool installed = settings::installed();
        WCHAR exe[32768]{};
        GetModuleFileNameW(nullptr, exe, DWORD(std::size(exe)));
        const bool portable = _wcsicmp(exe, settings::installation().c_str()) != 0;
        EnableWindow(GetDlgItem(window, INSTALL), portable);
        EnableWindow(GetDlgItem(window, REMOVE), portable && installed);
        CheckDlgButton(window, HIDE_NAMES, settings::hidden() ? BST_CHECKED : BST_UNCHECKED);
        CheckDlgButton(window, FLIGHT_MODE, settings::flight() ? BST_CHECKED : BST_UNCHECKED);
    };
    try {
        if (message == WM_INITDIALOG) { refresh(); return TRUE; }
        if (message != WM_COMMAND) return FALSE;
        const WORD button = LOWORD(param);
        switch (button) {
        case IDOK: case IDCANCEL: case PREVIEW_LIVE: case PREVIEW_DEMO:
            EndDialog(window, button);
            break;
        case FLIGHT_MODE:
            if (!settings::save(settings::preferences, L"Scene",
                                IsDlgButtonChecked(window, FLIGHT_MODE) == BST_CHECKED ? L"flight" : L"classic"))
                throw std::runtime_error("Cannot save");
            break;
        case HIDE_NAMES:
            if (!settings::save(settings::preferences, L"HideNames",
                                IsDlgButtonChecked(window, HIDE_NAMES) == BST_CHECKED ? L"1" : L"0"))
                throw std::runtime_error("Cannot save");
            break;
        case INSTALL:
            if (!settings::install()) throw std::runtime_error("Cannot install");
            MessageBoxW(window, L"Summit is selected. Check the wait time in Windows settings.",
                         L"Summit", MB_OK | MB_ICONINFORMATION);
            refresh();
            break;
        case REMOVE:
            if (!settings::uninstall()) throw std::runtime_error("Cannot uninstall");
            MessageBoxW(window, L"Summit was removed from this account.", L"Summit", MB_OK | MB_ICONINFORMATION);
            refresh();
            break;
        case OPEN_WINDOWS:
            ShellExecuteW(window, L"open", L"control.exe", L"desk.cpl,,1", nullptr, SW_SHOWNORMAL);
            break;
        default: return FALSE;
        }
        return TRUE;
    } catch (const std::exception &) {
        MessageBoxW(window, L"Windows could not apply this change. Check the account's screen saver policy "
                            L"and close any running preview before trying again.", L"Summit", MB_ICONWARNING);
        return TRUE;
    }
}

namespace {
constexpr UINT sampleReady = WM_APP + 1;
struct Display {
    HWND window = nullptr;
    ComPtr<ICoreWebView2Controller> controller;
    ComPtr<ICoreWebView2> web;
    bool loaded = false;

    void resize() {
        if (!controller) return;
        RECT rect{};
        GetClientRect(window, &rect);
        controller->put_Bounds(rect);
    }
};

struct Saver {
    HWND parent;
    bool demo, smoke, hideNames, flight;
    std::vector<std::unique_ptr<Display>> displays;
    ULONGLONG opened = GetTickCount64(), nextSample = 0;
    LASTINPUTINFO last{sizeof(last)};
    std::thread worker;
    std::mutex guard;
    std::wstring latest;
    bool sampling = false;
    std::unique_ptr<summit::Monitor> monitor;

    Saver(HWND preview, bool demoMode, bool smokeTest, bool smokeFlight = true)
        : parent(preview), demo(demoMode), smoke(smokeTest), hideNames(smokeTest || settings::hidden()),
          flight(smokeTest ? smokeFlight : settings::flight()) {}
    bool fullscreen() const { return !parent && !smoke; }

    ~Saver() {
        for (auto &display : displays) {
            if (display->controller) display->controller->Close();
            if (IsWindow(display->window)) DestroyWindow(display->window);
        }
        if (worker.joinable()) worker.join();
    }

    void update() {
        std::lock_guard<std::mutex> lock(guard);
        if (latest.empty()) return;
        for (auto &display : displays)
            if (display->loaded) display->web->PostWebMessageAsJson(latest.c_str());
    }

    void read() {
        if (demo || sampling) return;
        if (worker.joinable()) worker.join();
        sampling = true;
        nextSample = GetTickCount64() + 950;
        worker = std::thread([this, target = displays.front()->window] {
            std::wstring data;
            try {
                if (!monitor) {
                    monitor = std::make_unique<summit::Monitor>();
                    monitor->read();
                    Sleep(200);
                }
                data = wide(summit::sample(databasePath(), hideNames, monitor->read(), flight));
            } catch (const std::exception &) {
                data = wide("{" + summit::scene(flight) + ",\"rows\":null,\"metrics\":[null,null,null]}");
            }
            {
                std::lock_guard<std::mutex> lock(guard);
                latest = std::move(data);
            }
            PostMessageW(target, sampleReady, 0, 0);
        });
    }

    void tick() {
        const auto now = GetTickCount64();
        if (parent && !IsWindow(parent)) { PostQuitMessage(0); return; }
        if (smoke && now - opened > 25000) { PostQuitMessage(3); return; }
        if (fullscreen()) {
            LASTINPUTINFO current{sizeof(current)};
            if (GetLastInputInfo(&current)) {
                if (now - opened > 350 && current.dwTime != last.dwTime) PostQuitMessage(0);
                last = current;
            }
        }
        if (now >= nextSample) read();
    }

    static LRESULT CALLBACK procedure(HWND hwnd, UINT msg, WPARAM w, LPARAM l) {
        if (msg == WM_NCCREATE) {
            const auto params = reinterpret_cast<CREATESTRUCTW *>(l);
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, LONG_PTR(params->lpCreateParams));
        }
        auto *self = reinterpret_cast<Saver *>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
        if (!self) return DefWindowProcW(hwnd, msg, w, l);
        switch (msg) {
        case WM_TIMER: self->tick(); return 0;
        case sampleReady: self->sampling = false; self->update(); return 0;
        case WM_SIZE:
            for (auto &d : self->displays) if (d->window == hwnd) d->resize();
            return 0;
        case WM_SETCURSOR:
            if (self->fullscreen()) { SetCursor(nullptr); return TRUE; }
            break;
        case WM_KEYDOWN: case WM_SYSKEYDOWN: case WM_LBUTTONDOWN: case WM_RBUTTONDOWN:
        case WM_MBUTTONDOWN: case WM_MOUSEWHEEL:
            if (self->fullscreen()) PostQuitMessage(0);
            return 0;
        case WM_WTSSESSION_CHANGE:
            if (w == WTS_SESSION_LOCK || w == WTS_SESSION_LOGOFF || w == WTS_CONSOLE_DISCONNECT)
                PostQuitMessage(0);
            return 0;
        case WM_CLOSE: case WM_DESTROY: case WM_DISPLAYCHANGE:
            PostQuitMessage(0);
            return 0;
        }
        return DefWindowProcW(hwnd, msg, w, l);
    }

    bool add(const RECT &bounds) {
        auto display = std::make_unique<Display>();
        display->window = CreateWindowExW(fullscreen() ? WS_EX_TOPMOST | WS_EX_TOOLWINDOW : 0,
            L"SummitCanvas", L"Summit", (parent ? WS_CHILD : WS_POPUP) | WS_CLIPCHILDREN | WS_VISIBLE,
            bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top,
            parent, nullptr, GetModuleHandleW(nullptr), this);
        if (!display->window) return false;
        displays.push_back(std::move(display));
        return true;
    }

    static BOOL CALLBACK enumerate(HMONITOR, HDC, LPRECT rect, LPARAM data) {
        return reinterpret_cast<Saver *>(data)->add(*rect);
    }

    void attach(ICoreWebView2Environment *environment, Display *display) {
        const auto created = Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
            [this, display](HRESULT result, ICoreWebView2Controller *controller) -> HRESULT {
                if (FAILED(result) || !controller || FAILED(controller->get_CoreWebView2(&display->web))) {
                    PostQuitMessage(2);
                    return S_OK;
                }
                display->controller = controller;
                display->resize();
                auto *web = display->web.Get();
                ComPtr<ICoreWebView2Settings> settings;
                if (SUCCEEDED(web->get_Settings(&settings))) {
                    settings->put_AreDevToolsEnabled(FALSE);
                    settings->put_AreDefaultContextMenusEnabled(FALSE);
                    settings->put_AreDefaultScriptDialogsEnabled(FALSE);
                    settings->put_IsStatusBarEnabled(FALSE);
                    settings->put_IsZoomControlEnabled(FALSE);
                }
                EventRegistrationToken token{};
                web->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
                    [this, display](ICoreWebView2 *, ICoreWebView2NavigationCompletedEventArgs *event) -> HRESULT {
                        BOOL ok = FALSE;
                        event->get_IsSuccess(&ok);
                        if (!ok) PostQuitMessage(2);
                        else { display->loaded = true; update(); }
                        return S_OK;
                    }).Get(), &token);
                web->add_ProcessFailed(Callback<ICoreWebView2ProcessFailedEventHandler>(
                    [](ICoreWebView2 *, ICoreWebView2ProcessFailedEventArgs *) -> HRESULT {
                        PostQuitMessage(2); return S_OK;
                    }).Get(), &token);
                if (smoke) web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(
                    [this](ICoreWebView2 *, ICoreWebView2WebMessageReceivedEventArgs *event) -> HRESULT {
                        LPWSTR text = nullptr;
                        if (SUCCEEDED(event->TryGetWebMessageAsString(&text)) && text &&
                            wcscmp(text, flight ? L"painted:flight:MICROSLOP" : L"painted:classic:MICROSLOP") == 0)
                            PostQuitMessage(0);
                        CoTaskMemFree(text);
                        return S_OK;
                    }).Get(), &token);
                if (FAILED(web->NavigateToString(wide(summit::page).c_str()))) PostQuitMessage(2);
                return S_OK;
            });
        if (FAILED(environment->CreateCoreWebView2Controller(display->window, created.Get()))) PostQuitMessage(2);
    }

    int run() {
        WNDCLASSW klass{};
        klass.hInstance = GetModuleHandleW(nullptr);
        klass.hbrBackground = static_cast<HBRUSH>(GetStockObject(BLACK_BRUSH));
        klass.lpszClassName = L"SummitCanvas";
        klass.lpfnWndProc = procedure;
        if (!RegisterClassW(&klass)) return 2;
        if (parent) {
            RECT bounds{};
            if (!GetClientRect(parent, &bounds) || !add(bounds)) return 2;
        } else if (smoke) {
            if (!add({0, 0, 800, 500})) return 2;
        } else if (!EnumDisplayMonitors(nullptr, nullptr, enumerate, LPARAM(this)) || displays.empty()) return 2;
        const HWND first = displays.front()->window;
        if (fullscreen()) {
            WTSRegisterSessionNotification(first, NOTIFY_FOR_THIS_SESSION);
            SetForegroundWindow(first);
            GetLastInputInfo(&last);
        }
        if (demo) latest = wide(summit::demo(flight));
        const auto cache = settings::folder(FOLDERID_LocalAppData) / L"Summit" / L"WebView2";
        const auto created = Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [this](HRESULT result, ICoreWebView2Environment *env) -> HRESULT {
                if (FAILED(result) || !env) PostQuitMessage(2);
                else for (auto &display : displays) attach(env, display.get());
                return S_OK;
            });
        if (FAILED(CreateCoreWebView2EnvironmentWithOptions(nullptr, cache.c_str(), nullptr, created.Get())))
            return 2;
        if (!SetTimer(first, 1, 100, nullptr)) return 2;
        MSG message{};
        while (GetMessageW(&message, nullptr, 0, 0) > 0) {
            TranslateMessage(&message);
            DispatchMessageW(&message);
        }
        if (fullscreen()) WTSUnRegisterSessionNotification(first);
        return int(message.wParam);
    }
};
} // namespace

static int launch(HINSTANCE instance) {
    int argc = 0;
    LPWSTR *args = CommandLineToArgvW(GetCommandLineW(), &argc);
    std::wstring option = argc > 1 ? args[1] : L"/c";
    std::wstring handle = argc > 2 ? args[2] : L"";
    LocalFree(args);
    if (auto colon = option.find(L':'); colon != std::wstring::npos) {
        handle = option.substr(colon + 1);
        option.resize(colon);
    }
    if (option.size() == 2 && option.front() == L'-') option.front() = L'/';
    const auto owner = reinterpret_cast<HWND>(_wcstoui64(handle.c_str(), nullptr, 10));
    if (option == L"--check") return diagnostics();
    if (option == L"--install") return settings::install() ? 0 : 1;
    if (option == L"--uninstall") return settings::uninstall() ? 0 : 1;
    if (option == L"--smoke-test") return Saver(nullptr, false, true).run();
    if (option == L"--smoke-classic") return Saver(nullptr, false, true, false).run();
    if (!_wcsicmp(option.c_str(), L"/p"))
        return owner && IsWindow(owner) ? Saver(owner, true, false).run() : 1;
    if (!_wcsicmp(option.c_str(), L"/s")) return Saver(nullptr, false, false).run();
    if (option == L"--demo") return Saver(nullptr, true, false).run();
    if (_wcsicmp(option.c_str(), L"/c")) return 1;
    const auto button = DialogBoxW(instance, MAKEINTRESOURCEW(SETTINGS), owner, configure);
    if (button == PREVIEW_LIVE || button == PREVIEW_DEMO) {
        const int code = Saver(nullptr, button == PREVIEW_DEMO, false).run();
        if (code != 0) MessageBoxW(nullptr, L"Summit could not start. Check that Microsoft Edge WebView2 "
            L"Runtime is installed.", L"Summit", MB_ICONWARNING);
        return code;
    }
    return button == -1 ? 1 : 0;
}

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int) {
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    if (FAILED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED))) return 1;
    int code = 1;
    try { code = launch(instance); }
    catch (const std::exception &) { code = 1; }
    CoUninitialize();
    return code;
}
