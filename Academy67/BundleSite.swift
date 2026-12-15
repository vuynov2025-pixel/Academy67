import Foundation
import WebKit

final class BundleSite: NSObject, WKURLSchemeHandler {
    static let scheme = "academy67"
    static let host = "app"
    static let homepage = URL(string: "academy67://app/index.html")!

    private let site = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)
    private let directFiles: Set<String> = [
        "index.html", "academy-logo.png", "favicon.svg", "field-icon-1.svg", "field-icon-2.svg",
        "intro-logo.png", "intro.mp4", "login-accepted.jpg", "login-rejected.jpg", "snow.jpg",
        "base.css", "layout.css", "motion.css", "online-lessons.css", "theme.css", "preferences.css", "ios.css",
        "config.js", "core.js", "dialogs.js", "events.js", "intro.js", "supabase.js", "theme-init.js",
        "views.js", "preferences.js", "ios.js"
    ]
    private let mime: [String: String] = [
        "html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8",
        "js": "application/javascript; charset=utf-8", "png": "image/png",
        "jpg": "image/jpeg", "mp4": "video/mp4", "svg": "image/svg+xml"
    ]

    static func owns(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == scheme && url.host == host && url.user == nil &&
            url.password == nil && url.port == nil
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, Self.owns(url),
              ["GET", "HEAD"].contains(task.request.httpMethod ?? "GET") else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let name = url.path == "/" || url.path.isEmpty ? "index.html" : String(url.path.dropFirst())
        guard directFiles.contains(name),
              let data = try? Data(contentsOf: site.appendingPathComponent(name), options: .mappedIfSafe) else {
            respond(task, url: url, status: 404, headers: ["Content-Length":"0"], body: Data())
            return
        }

        let contentType = mime[URL(fileURLWithPath: name).pathExtension] ?? "application/octet-stream"
        var headers = ["Content-Type": contentType, "Accept-Ranges":"bytes",
                       "X-Content-Type-Options":"nosniff", "Cache-Control":"no-cache"]
        let head = task.request.httpMethod == "HEAD"
        if !head, let requestRange = task.request.value(forHTTPHeaderField: "Range") {
            guard let bounds = range(requestRange, count: data.count) else {
                headers["Content-Range"] = "bytes */\(data.count)"
                headers["Content-Length"] = "0"
                respond(task, url: url, status: 416, headers: headers, body: Data())
                return
            }
            headers["Content-Range"] = "bytes \(bounds.lowerBound)-\(bounds.upperBound - 1)/\(data.count)"
            headers["Content-Length"] = String(bounds.count)
            respond(task, url: url, status: 206, headers: headers, body: data.subdata(in: bounds))
        } else {
            headers["Content-Length"] = String(data.count)
            respond(task, url: url, status: 200, headers: headers, body: head ? Data() : data)
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private func respond(_ task: WKURLSchemeTask, url: URL, status: Int, headers: [String: String], body: Data) {
        guard let response = HTTPURLResponse(url: url, statusCode: status,
                                             httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        if !body.isEmpty { task.didReceive(body) }
        task.didFinish()
    }

    private func range(_ value: String, count: Int) -> Range<Int>? {
        guard value.hasPrefix("bytes="), !value.contains(","), count > 0 else { return nil }
        let parts = value.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }
        if parts[0].isEmpty {
            guard let suffix = Int(parts[1]), suffix > 0 else { return nil }
            return max(0, count - suffix)..<count
        }
        guard let start = Int(parts[0]), start >= 0, start < count else { return nil }
        if parts[1].isEmpty { return start..<count }
        guard let end = Int(parts[1]), end >= start else { return nil }
        return start..<(min(count - 1, end) + 1)
    }
}
