// Summit is a layer surface, so starting it doesn't retile or fullscreen a client.
#include <LayerShellQt/Window>
#include <QApplication>
#include <QElapsedTimer>
#include <QEvent>
#include <QJsonDocument>
#include <QMouseEvent>
#include <QScreen>
#include <QSocketNotifier>
#include <QWebEnginePage>
#include <QWebEngineSettings>
#include <QWebEngineView>
#include <QWindow>
#include <cstring>
#include <unistd.h>

class DismissOnInput final : public QObject {
    QElapsedTimer lifetime;
    QPointF origin;
    bool havePosition = false;

public:
    DismissOnInput() { lifetime.start(); }

    bool eventFilter(QObject *, QEvent *event) override {
        switch (event->type()) {
        case QEvent::MouseMove: {
            const auto point = static_cast<QMouseEvent *>(event)->globalPosition();
            // Ignore initial pointer placement when the compositor maps a surface.
            if (!havePosition || lifetime.elapsed() < 300) {
                havePosition = true;
                origin = point;
            }
            if ((point - origin).manhattanLength() <= 3) return false;
            break;
        }
        case QEvent::KeyPress:
        case QEvent::MouseButtonPress:
        case QEvent::TouchBegin:
        case QEvent::TabletPress:
        case QEvent::Wheel:
        case QEvent::NativeGesture:
            break;
        default:
            return false;
        }
        QCoreApplication::quit();
        return true;
    }
};

int main(int argc, char **argv) {
    if (argc == 2 && std::strcmp(argv[1], "--dependencies") == 0) return 0;
    QApplication app(argc, argv);
    app.setApplicationName("summit-screensaver");
    if (app.platformName() != "wayland") return 1;
    QApplication::setOverrideCursor(Qt::BlankCursor);
    DismissOnInput input;
    app.installEventFilter(&input);

    QString latest;
    QList<QWebEngineView *> views;
    const QUrl url = QUrl::fromLocalFile(app.applicationDirPath() + "/index.html");

    for (auto *screen : app.screens()) {
        auto *view = new QWebEngineView;
        views.push_back(view);
        view->setWindowFlags(Qt::FramelessWindowHint | Qt::Window);
        view->setScreen(screen);
        view->resize(screen->size());
        view->page()->setBackgroundColor(QColor("#0a0f25"));
        view->settings()->setAttribute(QWebEngineSettings::LocalContentCanAccessRemoteUrls, false);
        view->settings()->setAttribute(QWebEngineSettings::JavascriptCanOpenWindows, false);
        view->settings()->setAttribute(QWebEngineSettings::LocalStorageEnabled, false);
        QObject::connect(view, &QWebEngineView::loadFinished, view, [&, view](bool ok) {
            if (!ok) return QCoreApplication::exit(1);
            if (!latest.isEmpty()) view->page()->runJavaScript(latest);
        });
        QObject::connect(view, &QWebEngineView::renderProcessTerminated, &app, [] { QCoreApplication::exit(1); });
        view->load(url);
        view->winId();
        using Layer = LayerShellQt::Window;
        auto *layer = Layer::get(view->windowHandle());
        layer->setScope("org.omarchy.screensaver");
        layer->setScreen(screen);
        layer->setLayer(Layer::LayerOverlay);
        layer->setAnchors(Layer::Anchors(Layer::AnchorTop) | Layer::AnchorLeft | Layer::AnchorRight | Layer::AnchorBottom);
        layer->setDesiredSize({0, 0});
        layer->setExclusiveZone(-1);
        layer->setKeyboardInteractivity(Layer::KeyboardInteractivityExclusive);
        view->show();
    }
    if (views.empty()) return 1;
    // Stop on a monitor change so the window set always matches the desktop.
    QObject::connect(&app, &QGuiApplication::screenAdded, &app, &QCoreApplication::quit);
    QObject::connect(&app, &QGuiApplication::screenRemoved, &app, &QCoreApplication::quit);

    // The local feed is our only parent. EOF also dismisses every surface if
    // Omarchy stops the launcher before input reaches a window.
    QByteArray pending;
    QSocketNotifier channel(STDIN_FILENO, QSocketNotifier::Read);
    QObject::connect(&channel, &QSocketNotifier::activated, &app, [&] {
        char buffer[16384];
        const auto n = read(STDIN_FILENO, buffer, sizeof(buffer));
        if (n <= 0) return QCoreApplication::quit();
        pending.append(buffer, n);
        while (pending.contains('\n')) {
            const auto end = pending.indexOf('\n');
            const auto data = QJsonDocument::fromJson(pending.left(end));
            pending.remove(0, end + 1);
            if (!data.isObject()) continue;
            // Re-serialize as a JSON literal. Thread text never becomes markup.
            latest = "window.updateSummit?.(" + QString::fromUtf8(data.toJson(QJsonDocument::Compact)) + ")";
            for (auto *view : views) view->page()->runJavaScript(latest);
        }
    });
    const int result = app.exec();
    qDeleteAll(views);
    return result;
}
