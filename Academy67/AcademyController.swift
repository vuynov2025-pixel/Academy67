import Combine
import Foundation
import UIKit
import WebKit

struct SharedFile: Identifiable {
    let url: URL
    var id: URL { url }
}

@MainActor
final class AcademyController: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    @Published var loading = true
    @Published var ready = false
    @Published var intro = true
    @Published var dark = false
    @Published var motion = true
    @Published var effects = true
    @Published var error: String?
    @Published var downloadError: String?
    @Published var sharedFile: SharedFile?

    private var downloadDestinations: [ObjectIdentifier: URL] = [:]
    private var mostRecentShared: URL?
    private let bridge = AcademyBridge()

    lazy var webView: WKWebView = {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .audio
        config.setURLSchemeHandler(BundleSite(), forURLScheme: BundleSite.scheme)
        for name in ["academyAPI", "academyClipboard", "academyAppearance"] {
            config.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name: name)
        }
        bridge.owner = self
        let browser = WKWebView(frame: .zero, configuration: config)
        browser.navigationDelegate = self
        browser.uiDelegate = self
        browser.isOpaque = false
        browser.backgroundColor = .clear
        browser.scrollView.backgroundColor = .clear
        browser.scrollView.contentInsetAdjustmentBehavior = .never
        browser.scrollView.keyboardDismissMode = .interactive
        browser.allowsBackForwardNavigationGestures = false
        var start = BundleSite.homepage
        if let argument = ProcessInfo.processInfo.arguments.firstIndex(of: "--academy-screen"),
           ProcessInfo.processInfo.arguments.indices.contains(argument + 1),
           ProcessInfo.processInfo.arguments[argument + 1] == "board" {
            var link = URLComponents(url: start, resolvingAgainstBaseURL: false)!
            link.fragment = "/board"
            if let url = link.url { start = url }
        }
        browser.load(URLRequest(url: start))
        return browser
    }()

    func reload() {
        error = nil
        ready = false
        loading = true
        if BundleSite.owns(webView.url) {
            webView.reload()
        } else {
            webView.load(URLRequest(url: BundleSite.homepage))
        }
    }

    func setAppearance(_ values: [String: Any]) {
        dark = values["dark"] as? Bool ?? false
        motion = values["motion"] as? Bool ?? true
        effects = values["glass"] as? Bool ?? true
        intro = values["intro"] as? Bool ?? false
    }

    func openSettings() {
        webView.evaluateJavaScript("if (window.a67Prefs) window.a67Prefs.open()")
    }

    func goToTop() {
        webView.scrollView.setContentOffset(.zero, animated: motion && !UIAccessibility.isReduceMotionEnabled)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        error = nil
        loading = false
        ready = true
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        showFailure(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        showFailure(error)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loading = false
        ready = false
        error = "iOS выгрузила экран. Откройте его снова."
    }

    private func showFailure(_ failure: Error) {
        guard (failure as NSError).code != NSURLErrorCancelled else { return }
        ready = false
        loading = false
        error = "Не удалось загрузить экран. Попробуйте открыть его снова."
    }

    func webView(_ webView: WKWebView,
                 decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.shouldPerformDownload && (BundleSite.owns(url) || url.scheme == "blob") {
            decisionHandler(.download)
            return
        }
        if BundleSite.owns(url) { decisionHandler(.allow); return }
        if action.targetFrame?.isMainFrame == false && url.scheme == "https",
           ["www.youtube-nocookie.com", "rutube.ru"].contains(url.host ?? "") {
            decisionHandler(.allow)
            return
        }
        let userLink = action.navigationType == .linkActivated ||
            (action.targetFrame == nil && action.sourceFrame.isMainFrame)
        if userLink && ["https","mailto"].contains(url.scheme ?? "") && url.user == nil && url.password == nil {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                  suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let name = URL(fileURLWithPath: suggestedFilename).lastPathComponent
        guard !["", ".", "..", "/"].contains(name) else { completionHandler(nil); return }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false)
            let file = folder.appendingPathComponent(name)
            downloadDestinations[ObjectIdentifier(download)] = file
            completionHandler(file)
        } catch { completionHandler(nil); downloadError = "Не удалось создать временный файл." }
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloadDestinations.removeValue(forKey: ObjectIdentifier(download)) else { return }
        mostRecentShared = file
        sharedFile = SharedFile(url: file)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let file = downloadDestinations.removeValue(forKey: ObjectIdentifier(download)) {
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
        }
        downloadError = "Попробуйте сохранить файл ещё раз."
    }

    func finishSharing() {
        guard let url = mostRecentShared else { return }
        try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
        mostRecentShared = nil
    }
}
