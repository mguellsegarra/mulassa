import UIKit
import WebKit

// Test builds only: mulassa://joc?url=<http(s) page> opens any live page (an agent's dev server on the LAN, beta) full screen
// as if it were one of the app's games, so a game still in the works can use the phone's vibration. Outside the launcher's
// bridge on purpose: the page gets no session and no Capacitor plugins, only navigator.vibrate, which iOS's web view lacks
// and Plassa's haptics.js already falls back to. shortcut: any host may be linked; limit hosts before this reaches the App Store.
enum LinkedPage {
    static func page(in link: URL) -> URL? {
        guard isTestBuild, link.scheme == "mulassa", link.host == "joc",
              let raw = URLComponents(url: link, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "url" })?.value,
              let page = URL(string: raw), page.scheme == "http" || page.scheme == "https" else { return nil }
        return page
    }

    // Debug builds and TestFlight (its receipt is the sandbox one); an App Store install ignores the links.
    private static var isTestBuild: Bool {
        #if DEBUG
        return true
        #else
        return Bundle.main.appStoreReceiptURL?.lastPathComponent == "sandboxReceipt"
        #endif
    }

    // Over whatever shows (the launcher, or a game it opened). A second link closes the page already open and opens a fresh
    // one: loading it into the same web view kept the earlier games alive in its back/forward cache (350-550 MB each plus
    // their WebGL), and after many links a game took ~30 s to start until the app was killed (8 Dec 2026).
    static func open(_ page: URL, from root: UIViewController?) {
        var top = root
        while let next = top?.presentedViewController {
            if let open = next as? LinkedPageController, let under = open.presentingViewController {
                open.dismiss(animated: false) { LinkedPage.open(page, from: under) } // also closes the shake's alert over it
                return
            }
            top = next
        }
        let controller = LinkedPageController()
        controller.load(page)
        top?.present(controller, animated: true)
    }
}

final class LinkedPageController: UIViewController, WKScriptMessageHandler {
    // navigator.vibrate(ms | [on, off, on…]): each «on» a tap whose strength follows its length, at its place in the pattern.
    private static let vibrate = """
    navigator.vibrate = p => {
      const steps = (Array.isArray(p) ? p : [p]).map(Number);
      let at = 0;
      steps.forEach((ms, i) => { if (i % 2 === 0 && ms > 0) window.webkit.messageHandlers.vibrate.postMessage({ at, ms }); at += ms; });
      return true;
    };
    """
    private lazy var web: WKWebView = {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addUserScript(WKUserScript(source: Self.vibrate, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(WeakMessages(self), name: "vibrate")
        let web = WKWebView(frame: .zero, configuration: config)
        web.isInspectable = true // Safari's Web Inspector, for the agents' debugging
        web.allowsBackForwardNavigationGestures = true
        web.scrollView.contentInsetAdjustmentBehavior = .never // as the games' bridge (capacitor.config.json contentInset)
        web.scrollView.bounces = false
        web.isOpaque = false
        web.backgroundColor = .black
        return web
    }()
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let rigid = UIImpactFeedbackGenerator(style: .rigid)
    private let soft = UIImpactFeedbackGenerator(style: .soft)
    private let notice = UINotificationFeedbackGenerator()

    init() {
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .fullScreen
    }
    required init?(coder: NSCoder) { fatalError("not from a storyboard") }

    func load(_ page: URL) { web.load(URLRequest(url: page, cachePolicy: .reloadIgnoringLocalCacheData)) }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web)

        [light, medium, heavy, rigid, soft].forEach { $0.prepare() }; notice.prepare()
    }

    // No ✕ over the game (owner, 7 Dec 2026): shaking the phone asks whether to go back to the menu.
    // The shake climbs the responder chain from the web view up to here.
    override var canBecomeFirstResponder: Bool { true }
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }
    override func motionEnded(_ motion: UIEvent.EventSubtype, with event: UIEvent?) {
        guard motion == .motionShake, presentedViewController == nil else { return super.motionEnded(motion, with: event) }
        // shortcut: provisional Catalan copy for a test-only screen; Codex writes the final strings if it ever ships
        let ask = UIAlertController(title: "Tornar al menú?", message: nil, preferredStyle: .alert)
        ask.addAction(UIAlertAction(title: "Continua jugant", style: .cancel))
        ask.addAction(UIAlertAction(title: "Torna al menú", style: .destructive) { [weak self] _ in self?.dismiss(animated: true) })
        present(ask, animated: true)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let at = body["at"] as? Double, let ms = body["ms"] as? Double else { return }
        // Plassa's haptics.js names Pixel Flow's presets (Nice Vibrations' iOS ones) for the games that copy them
        switch body["preset"] as? String {
        case "light": light.impactOccurred(); return
        case "medium": medium.impactOccurred(); return
        case "heavy": heavy.impactOccurred(); return
        case "rigid": rigid.impactOccurred(); return
        case "soft": soft.impactOccurred(); return
        case "success": notice.notificationOccurred(.success); return
        default: break
        }
        // Plassa's lengths: a tap 8 ms, a hit 15, a miss or a blast 45-160
        let generator = ms <= 10 ? light : ms <= 25 ? medium : heavy
        DispatchQueue.main.asyncAfter(deadline: .now() + min(at, 5000) / 1000) { generator.impactOccurred() }
    }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        traitCollection.userInterfaceIdiom == .pad ? .all : .portrait // as the launcher's games
    }
}

// The content controller keeps its handlers strongly: this breaks the loop back to the page's controller.
private final class WeakMessages: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}
