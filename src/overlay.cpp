// Omarchy uses a layer surface so launching Summit doesn't retile a client.
// Other Linux desktops use a normal Qt full-screen window on each screen.
#ifdef SUMMIT_OMARCHY
#include <LayerShellQt/Window>
#endif
#include <QApplication>
#include <QElapsedTimer>
#include <QEvent>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QMouseEvent>
#include <QRegularExpression>
#include <QScreen>
#include <QSocketNotifier>
#include <QSysInfo>
#include <QWebEnginePage>
#include <QWebEngineSettings>
#include <QWebEngineView>
#include <QWindow>
#include <cstdio>
#include <cstring>
#include <unistd.h>

class DismissOnInput final : public QObject {
    QElapsedTimer lifetime;
    QPointF origin;
    bool havePosition = false;

public:
    DismissOnInput() { lifetime.start(); }

    bool eventFilter(QObject *receiver, QEvent *event) override {
        switch (event->type()) {
        case QEvent::Close:
            if (!qobject_cast<QWebEngineView *>(receiver)) return false;
            break;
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

static QString distributionId() {
    // Qt reads ID from os-release. ID_LIKE would collapse both CachyOS
    // and Omarchy into Arch. Some Qt releases keep single quotes here.
    auto id = QSysInfo::productType().trimmed().toLower();
    if (id.size() >= 2 && id.startsWith('\'') && id.endsWith('\'')) id = id.mid(1, id.size() - 2);
    const QRegularExpression valid("^[a-z0-9][a-z0-9._-]{0,63}$");
    if (id == "unknown" || !valid.match(id).hasMatch()) return "linux";
    return id;
}

int main(int argc, char **argv) {
    if (argc == 2 && std::strcmp(argv[1], "--dependencies") == 0) return 0;
    const QString distro = distributionId();
    if (argc == 2 && std::strcmp(argv[1], "--distribution") == 0) {
        std::puts(qPrintable(distro));
        return 0;
    }
    QApplication app(argc, argv);
    app.setApplicationName("summit-screensaver");
#ifdef SUMMIT_OMARCHY
    if (app.platformName() != "wayland") return 1;
#endif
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
        QObject::connect(view, &QWebEngineView::titleChanged, view, &QWidget::setWindowTitle);
        QObject::connect(view, &QWebEngineView::loadFinished, view, [&, view](bool ok) {
            if (!ok) return QCoreApplication::exit(1);
            if (!latest.isEmpty()) view->page()->runJavaScript(latest);
        });
        QObject::connect(view, &QWebEngineView::renderProcessTerminated, &app, [] { QCoreApplication::exit(1); });
        view->load(url);
#ifdef SUMMIT_OMARCHY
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
#else
        view->setGeometry(screen->geometry());
        view->showFullScreen();
#endif
    }
    if (views.empty()) return 1;
    // Stop on a monitor change so the window set always matches the desktop.
    QObject::connect(&app, &QGuiApplication::screenAdded, &app, &QCoreApplication::quit);
    QObject::connect(&app, &QGuiApplication::screenRemoved, &app, &QCoreApplication::quit);

    // The local feed is our only parent. EOF also dismisses every surface if
    // the desktop stops the launcher before input reaches a window.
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
            // Keep the native OS identity separate from activity and demo data.
            const QJsonDocument args(QJsonArray{data.object(), "linux", distro});
            latest = "window.updateSummit?.(..." + QString::fromUtf8(args.toJson(QJsonDocument::Compact)) + ")";
            for (auto *view : views) view->page()->runJavaScript(latest);
        }
    });
    const int result = app.exec();
    qDeleteAll(views);
    return result;
}
