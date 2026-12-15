import Foundation
import UIKit
import WebKit

private struct APIConfig: Decodable {
    let origin: URL
    let publishableKey: String

    static func load() -> Self? {
        guard let url = Bundle.main.url(forResource: "APIConfig", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let config = try? JSONDecoder().decode(Self.self, from: data),
              config.origin.scheme == "https",
              config.origin.host?.hasSuffix(".supabase.co") == true,
              config.publishableKey.hasPrefix("sb_publishable_") else { return nil }
        return config
    }
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@MainActor
final class AcademyBridge: NSObject, WKScriptMessageHandlerWithReply {
    weak var owner: AcademyController?
    private let config = APIConfig.load()
    private lazy var network: URLSession = {
        let session = URLSessionConfiguration.ephemeral
        session.timeoutIntervalForRequest = 18
        session.timeoutIntervalForResource = 20
        session.httpShouldSetCookies = false
        session.urlCache = nil
        return URLSession(configuration: session, delegate: NoRedirect(), delegateQueue: nil)
    }()

    func userContentController(_ contentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame,
              BundleSite.owns(message.frameInfo.request.url) else {
            replyHandler(nil, "Запрос отклонён")
            return
        }
        switch message.name {
        case "academyAppearance":
            guard let values = message.body as? [String: Any] else { replyHandler(nil, "Некорректный запрос"); return }
            owner?.setAppearance(values)
            replyHandler(true, nil)
        case "academyClipboard":
            guard let text = message.body as? String, text.utf8.count <= 4096 else {
                replyHandler(nil, "Текст слишком длинный")
                return
            }
            UIPasteboard.general.setItems([["public.utf8-plain-text": text]],
                                          options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(600)])
            replyHandler(true, nil)
        case "academyAPI":
            perform(message.body, reply: replyHandler)
        default:
            replyHandler(nil, "Запрос отклонён")
        }
    }

    private func perform(_ body: Any, reply: @escaping (Any?, String?) -> Void) {
        guard let config, let args = body as? [String: Any],
              let rawURL = args["url"] as? String, rawURL.utf8.count <= 8192,
              let url = URL(string: rawURL), url.scheme == "https",
              url.host == config.origin.host, url.port == nil, url.user == nil, url.password == nil,
              url.fragment == nil, let method = args["method"] as? String,
              allows(path: url.path, method: method),
              let bodyText = args["body"] as? String, bodyText.utf8.count <= 96 * 1024 else {
            reply(nil, "Запрос отклонён")
            return
        }
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.setValue(config.publishableKey, forHTTPHeaderField: "apikey")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let auth = args["auth"] as? String, auth.hasPrefix("Bearer "),
           auth.utf8.count <= 12 * 1024, !auth.contains("\r"), !auth.contains("\n") {
            request.setValue(auth, forHTTPHeaderField: "Authorization")
        }
        if let prefer = args["prefer"] as? String, ["return=minimal","return=representation"].contains(prefer) {
            request.setValue(prefer, forHTTPHeaderField: "Prefer")
        }
        if !bodyText.isEmpty && method != "GET" { request.httpBody = Data(bodyText.utf8) }
        Task { @MainActor in
            do {
                let (data, response) = try await network.data(for: request)
                guard let response = response as? HTTPURLResponse else { reply(nil, "Нет ответа сервера"); return }
                reply(["status": response.statusCode, "text": String(decoding: data, as: UTF8.self)], nil)
            } catch {
                reply(nil, "Сервер недоступен. Проверьте подключение.")
            }
        }
    }

    private func allows(path: String, method: String) -> Bool {
        switch path {
        case "/auth/v1/signup", "/auth/v1/token", "/auth/v1/logout": return method == "POST"
        case "/auth/v1/user": return method == "GET" || method == "PUT"
        case "/rest/v1/a67_profiles", "/rest/v1/a67_role_requests", "/rest/v1/a67_announcements":
            return ["GET", "POST", "PATCH"].contains(method)
        default: return false
        }
    }
}
