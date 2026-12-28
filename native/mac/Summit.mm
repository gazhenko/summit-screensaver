#import <AppKit/AppKit.h>
#import <ServiceManagement/ServiceManagement.h>
#import <WebKit/WebKit.h>
#include "Metrics.hpp"

static std::string databasePath() {
    NSString *home = NSProcessInfo.processInfo.environment[@"T3CODE_HOME"];
    if (!home.length) home = [NSHomeDirectory() stringByAppendingPathComponent:@".t3"];
    return [home stringByAppendingPathComponent:@"userdata/statev2.sqlite"].fileSystemRepresentation;
}

static double secondsIdle() {
    return CGEventSourceSecondsSinceLastEventType(kCGEventSourceStateCombinedSessionState,
                                                  kCGAnyInputEventType);
}

@interface SummitWindow : NSWindow
@end
@implementation SummitWindow
- (BOOL)canBecomeKeyWindow { return YES; }
@end

@interface Summit : NSObject <NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate> {
    NSStatusItem *status;
    NSUserDefaults *preferences;
    NSMutableArray<SummitWindow *> *windows;
    NSMutableSet<NSString *> *blocks;
    NSTimer *timer;
    id input;
    BOOL armed, showing, demo, smokeTest, sampling, flight;
    double opened, nextSample;
    NSUInteger generation;
    summit::Monitor monitor;
}
@end

@implementation Summit
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    preferences = NSUserDefaults.standardUserDefaults;
    [preferences registerDefaults:@{@"idleSeconds": @150, @"scene": @"flight"}];
    windows = [NSMutableArray array];
    blocks = [NSMutableSet set];
    armed = YES;
    smokeTest = [NSProcessInfo.processInfo.arguments containsObject:@"--smoke-test"] ||
        [NSProcessInfo.processInfo.arguments containsObject:@"--smoke-classic"];
    if (!smokeTest) {
        status = [NSStatusBar.systemStatusBar statusItemWithLength:NSVariableStatusItemLength];
        status.button.image = [NSImage imageWithSystemSymbolName:@"mountain.2" accessibilityDescription:@"Summit"];
        if (!status.button.image) status.button.title = @"Summit";
        status.button.toolTip = @"Summit · T3 Code";
        [self rebuildMenu];
    }

    NSNotificationCenter *space = NSWorkspace.sharedWorkspace.notificationCenter;
    for (NSString *name in @[NSWorkspaceScreensDidSleepNotification, NSWorkspaceScreensDidWakeNotification,
                             NSWorkspaceSessionDidResignActiveNotification, NSWorkspaceSessionDidBecomeActiveNotification]) {
        [space addObserver:self selector:@selector(session:) name:name object:nil];
    }
    for (NSString *name in @[@"com.apple.screenIsLocked", @"com.apple.screenIsUnlocked",
                             @"com.apple.screensaver.didstart", @"com.apple.screensaver.didstop"]) {
        [NSDistributedNotificationCenter.defaultCenter addObserver:self selector:@selector(session:)
                                                            name:name object:nil];
    }
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(displaysChanged:)
                                               name:NSApplicationDidChangeScreenParametersNotification object:nil];
    [self scheduleTimer];
    if (smokeTest) {
        [self show:NO];
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 20 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            exit(2);
        });
    } else if ([NSProcessInfo.processInfo.arguments containsObject:@"--demo"]) {
        [self show:YES];
    }
}

- (NSMenuItem *)item:(NSString *)title action:(SEL)action menu:(NSMenu *)menu {
    NSMenuItem *entry = [menu addItemWithTitle:title action:action keyEquivalent:@""];
    entry.target = self;
    return entry;
}

- (void)rebuildMenu {
    NSMenu *menu = [NSMenu new];
    [self item:@"Start Summit Now" action:@selector(start:) menu:menu];
    [self item:@"Preview with Sample Tasks" action:@selector(preview:) menu:menu];
    [menu addItem:NSMenuItem.separatorItem];
    NSMenu *scenes = [NSMenu new];
    [self item:@"Scene" action:NULL menu:menu].submenu = scenes;
    for (NSString *name in @[@"flight", @"classic"]) {
        NSMenuItem *entry = [self item:name.capitalizedString action:@selector(scene:) menu:scenes];
        entry.representedObject = name;
        entry.state = [name isEqual:[preferences stringForKey:@"scene"]] ? NSControlStateValueOn : NSControlStateValueOff;
    }
    NSMenu *delays = [NSMenu new];
    [self item:@"Start After" action:NULL menu:menu].submenu = delays;
    NSArray<NSNumber *> *seconds = @[@0, @60, @150, @300, @600, @900];
    NSArray *labels = @[@"Only Start Manually", @"1 Minute", @"2½ Minutes", @"5 Minutes", @"10 Minutes", @"15 Minutes"];
    for (NSUInteger i = 0; i < seconds.count; i++) {
        NSMenuItem *entry = [self item:labels[i] action:@selector(delay:) menu:delays];
        entry.tag = seconds[i].integerValue;
        entry.state = entry.tag == [preferences integerForKey:@"idleSeconds"] ? NSControlStateValueOn : NSControlStateValueOff;
    }
    [self item:@"Hide Project and Task Names" action:@selector(privacy:) menu:menu].state =
        [preferences boolForKey:@"private"] ? NSControlStateValueOn : NSControlStateValueOff;
    SMAppServiceStatus login = SMAppService.mainAppService.status;
    [self item:@"Open at Login" action:@selector(login:) menu:menu].state =
        login == SMAppServiceStatusEnabled ? NSControlStateValueOn : NSControlStateValueOff;
    [menu addItem:NSMenuItem.separatorItem];
    NSMenuItem *quit = [self item:@"Quit Summit" action:@selector(terminate:) menu:menu];
    quit.target = NSApp;
    quit.keyEquivalent = @"q";
    status.menu = menu;
}

- (void)start:(id)sender { [self show:NO]; }
- (void)preview:(id)sender { [self show:YES]; }
- (void)scene:(NSMenuItem *)sender {
    [preferences setObject:sender.representedObject forKey:@"scene"];
    [self rebuildMenu];
}
- (void)privacy:(id)sender {
    [preferences setBool:![preferences boolForKey:@"private"] forKey:@"private"];
    [self rebuildMenu];
}
- (void)delay:(NSMenuItem *)sender {
    [preferences setInteger:sender.tag forKey:@"idleSeconds"];
    armed = YES;
    [self rebuildMenu];
}
- (void)login:(id)sender {
    SMAppService *service = SMAppService.mainAppService;
    NSError *error = nil;
    if (service.status == SMAppServiceStatusEnabled) [service unregisterAndReturnError:&error];
    else if (service.status == SMAppServiceStatusRequiresApproval) [SMAppService openSystemSettingsLoginItems];
    else [service registerAndReturnError:&error];
    if (error) [NSApp presentError:error];
    [self rebuildMenu];
}

- (void)scheduleTimer {
    [timer invalidate];
    timer = [NSTimer scheduledTimerWithTimeInterval:showing ? .1 : 1.0
                                            target:self selector:@selector(tick:) userInfo:nil repeats:YES];
    timer.tolerance = showing ? .02 : .2;
}

- (void)tick:(NSTimer *)sender {
    if (smokeTest || blocks.count) return;
    double idle = secondsIdle();
    if (showing) {
        double now = NSProcessInfo.processInfo.systemUptime;
        if (now - opened > .5 && idle + .25 < now - opened) [self dismiss];
        else if (now >= nextSample && !demo) [self sample];
    } else {
        NSInteger timeout = [preferences integerForKey:@"idleSeconds"];
        if (idle < 2) armed = YES;
        if (armed && timeout > 0 && idle >= timeout) [self show:NO];
    }
}

- (void)session:(NSNotification *)event {
    NSString *name = event.name;
    if ([name isEqual:NSWorkspaceScreensDidSleepNotification]) [blocks addObject:@"sleep"];
    if ([name isEqual:NSWorkspaceScreensDidWakeNotification]) [blocks removeObject:@"sleep"];
    if ([name isEqual:NSWorkspaceSessionDidResignActiveNotification]) [blocks addObject:@"session"];
    if ([name isEqual:NSWorkspaceSessionDidBecomeActiveNotification]) [blocks removeObject:@"session"];
    if ([name isEqual:@"com.apple.screenIsLocked"]) [blocks addObject:@"lock"];
    if ([name isEqual:@"com.apple.screenIsUnlocked"]) [blocks removeObject:@"lock"];
    if ([name isEqual:@"com.apple.screensaver.didstart"]) [blocks addObject:@"saver"];
    if ([name isEqual:@"com.apple.screensaver.didstop"]) [blocks removeObject:@"saver"];
    armed = NO;
    [self dismiss];
}

- (void)displaysChanged:(NSNotification *)event { [self dismiss]; }

- (void)show:(BOOL)preview {
    if (showing || blocks.count || !NSScreen.screens.count) return;
    showing = YES;
    demo = preview;
    flight = smokeTest ? ![NSProcessInfo.processInfo.arguments containsObject:@"--smoke-classic"] :
        ![[preferences stringForKey:@"scene"] isEqual:@"classic"];
    armed = NO;
    opened = NSProcessInfo.processInfo.systemUptime;
    nextSample = opened + 1;
    ++generation;
    for (NSScreen *screen in NSScreen.screens) {
        NSRect bounds = smokeTest ? NSMakeRect(0, 0, 800, 500) : screen.frame;
        SummitWindow *window = [[SummitWindow alloc] initWithContentRect:bounds
            styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
        window.releasedWhenClosed = NO;
        window.backgroundColor = [NSColor colorWithSRGBRed:.04 green:.06 blue:.14 alpha:1];
        window.level = smokeTest ? NSNormalWindowLevel : NSStatusWindowLevel + 1;
        window.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces |
            NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorIgnoresCycle;
        WKWebViewConfiguration *config = [WKWebViewConfiguration new];
        config.websiteDataStore = WKWebsiteDataStore.nonPersistentDataStore;
        if (smokeTest) [config.userContentController addScriptMessageHandler:self name:@"summit"];
        WKWebView *web = [[WKWebView alloc] initWithFrame:NSMakeRect(0, 0, bounds.size.width, bounds.size.height)
                                          configuration:config];
        web.navigationDelegate = self;
        web.underPageBackgroundColor = window.backgroundColor;
        window.contentView = web;
        [windows addObject:window];
        [web loadHTMLString:[NSString stringWithUTF8String:summit::page] baseURL:nil];
        [window orderFrontRegardless];
        if (smokeTest) break;
    }
    if (!smokeTest) {
        [NSApp activateIgnoringOtherApps:YES];
        [windows.firstObject makeKeyAndOrderFront:nil];
        [NSCursor setHiddenUntilMouseMoves:YES];
        NSEventMask mask = NSEventMaskKeyDown | NSEventMaskLeftMouseDown | NSEventMaskRightMouseDown |
            NSEventMaskOtherMouseDown | NSEventMaskScrollWheel | NSEventMaskGesture;
        input = [NSEvent addLocalMonitorForEventsMatchingMask:mask handler:^NSEvent *(NSEvent *event) {
            [self dismiss];
            return nil;
        }];
    }
    [self scheduleTimer];
}

- (void)sendPayload:(NSString *)payload toView:(WKWebView *)web {
    NSInteger major = NSProcessInfo.processInfo.operatingSystemVersion.majorVersion;
    [web callAsyncJavaScript:@"window.updateSummit(JSON.parse(payload), 'macos', major)"
                   arguments:@{@"payload": payload, @"major": @(major)} inFrame:nil
              inContentWorld:WKContentWorld.pageWorld completionHandler:nil];
}

- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)navigation {
    if (!showing) return;
    if (demo) {
        NSString *payload = [NSString stringWithUTF8String:summit::demo(flight).c_str()];
        [self sendPayload:payload toView:web];
    } else [self sample];
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web { [self dismiss]; }
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)nav withError:(NSError *)error {
    [self dismiss];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (!smokeTest || ![message.body isKindOfClass:NSString.class]) return;
    NSString *reply = message.body;
    if ([reply hasPrefix:(flight ? @"painted:flight:" : @"painted:classic:")]) {
        printf("%s\n", reply.UTF8String);
        [NSApp terminate:nil];
    }
}

- (void)sample {
    if (sampling || !showing || demo) return;
    sampling = YES;
    NSUInteger current = generation;
    BOOL hide = smokeTest || [preferences boolForKey:@"private"];
    BOOL fly = flight;
    nextSample = NSProcessInfo.processInfo.systemUptime + .95;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        @autoreleasepool {
            const auto payload = summit::sample(databasePath(), hide, self->monitor.read(), fly);
            NSString *json = [NSString stringWithUTF8String:payload.c_str()];
            dispatch_async(dispatch_get_main_queue(), ^{
                self->sampling = NO;
                if (!json || !self->showing || current != self->generation) return;
                for (SummitWindow *window in self->windows) {
                    WKWebView *web = (WKWebView *)window.contentView;
                    [self sendPayload:json toView:web];
                }
            });
        }
    });
}

- (void)dismiss {
    if (!showing) return;
    showing = NO;
    ++generation;
    if (input) [NSEvent removeMonitor:input];
    input = nil;
    [NSCursor setHiddenUntilMouseMoves:NO];
    for (SummitWindow *window in windows) [window close];
    [windows removeAllObjects];
    [self scheduleTimer];
    if (!smokeTest) [NSApp hide:nil];
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc == 2 && std::string(argv[1]) == "--check") {
            summit::Monitor metrics;
            metrics.read();
            [NSThread sleepForTimeInterval:.25];
            const auto sample = metrics.read();
            const auto data = summit::rows(databasePath(), true);
            const char *state = data == "null" ? "unavailable" : data == "[]" ? "idle" : "active";
            printf("{\"t3\":\"%s\",\"cpu\":%s,\"memory\":%s,\"gpu\":%s}\n", state,
                   summit::value(sample.cpu).c_str(), summit::value(sample.memory).c_str(),
                   summit::value(sample.gpu).c_str());
            return 0;
        }
        NSApplication *app = NSApplication.sharedApplication;
        Summit *delegate = [Summit new];
        app.delegate = delegate;
        [app run];
    }
    return 0;
}
