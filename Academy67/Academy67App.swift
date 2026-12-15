import SwiftUI
import UIKit
import WebKit

@main
struct Academy67App: App {
    var body: some Scene {
        WindowGroup { AcademyScreen() }
    }
}

struct AcademyScreen: View {
    @StateObject private var controller = AcademyController()
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var keyboardVisible = false

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                AcademyWebView(controller: controller)
                if let error = controller.error {
                    VStack(spacing: 16) {
                        Image(systemName: "wifi.exclamationmark").font(.largeTitle).accessibilityHidden(true)
                        Text("Не удалось открыть «Академию 67»").font(.headline)
                        Text(error).font(.subheadline).foregroundStyle(.secondary)
                        Button("Попробовать снова") { controller.reload() }
                            .buttonStyle(.borderedProminent)
                    }
                    .multilineTextAlignment(.center)
                    .padding(24)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(uiColor: .systemBackground))
                } else if controller.loading {
                    ProgressView("Открываем Академию 67…")
                        .padding(22)
                        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 22))
                        .accessibilityIdentifier("academy-loading")
                        .allowsHitTesting(false)
                }
            }
            if controller.ready && !controller.intro && !keyboardVisible && controller.error == nil {
                labelBar
                    .padding(.horizontal, 12)
                    .padding(.vertical, 5)
            }
        }
        .background(controller.dark ? Color(red: 0.13, green: 0.11, blue: 0.08) : Color(red: 1, green: 0.95, blue: 0.79))
        .preferredColorScheme(controller.dark ? .dark : .light)
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillShowNotification)) { _ in
            keyboardVisible = true
        }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillHideNotification)) { _ in
            keyboardVisible = false
        }
        .sheet(item: $controller.sharedFile, onDismiss: controller.finishSharing) { file in
            ShareFile(url: file.url)
        }
        .alert("Файл не сохранён", isPresented: Binding(
            get: { controller.downloadError != nil },
            set: { if !$0 { controller.downloadError = nil } }
        )) {
            Button("Закрыть", role: .cancel) { controller.downloadError = nil }
        } message: {
            Text(controller.downloadError ?? "")
        }
    }

    private var labelBar: some View {
        HStack(spacing: 13) {
            Image(systemName: "graduationcap").font(.subheadline).accessibilityHidden(true)
            Text("Академия 67").font(.subheadline.weight(.semibold)).lineLimit(1)
            Spacer(minLength: 3)
            Button { controller.goToTop() } label: {
                Image(systemName: "arrow.up").frame(width: 44, height: 44)
            }.accessibilityLabel("Наверх")
            Button { controller.openSettings() } label: {
                Image(systemName: "slider.horizontal.3").frame(width: 44, height: 44)
            }
            .accessibilityLabel("Настройки приложения")
            .accessibilityIdentifier("academy-native-settings")
        }
        .buttonStyle(.plain)
        .padding(.leading, 14)
        .padding(.trailing, 4)
        .modifier(AcademyGlass(
            enabled: controller.effects && !reduceTransparency,
            animated: controller.motion && !reduceMotion
        ))
    }
}

private struct AcademyGlass: ViewModifier {
    let enabled: Bool
    let animated: Bool

    @ViewBuilder func body(content: Content) -> some View {
        if enabled {
            #if compiler(>=6.2)
            if #available(iOS 26.0, *) {
                content.glassEffect(.regular.interactive(animated), in: Capsule())
            } else {
                content.background(.thinMaterial, in: Capsule())
            }
            #else
            content.background(.thinMaterial, in: Capsule())
            #endif
        } else {
            content.background(Color(uiColor: .secondarySystemBackground), in: Capsule())
        }
    }
}

private struct ShareFile: UIViewControllerRepresentable {
    let url: URL

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [url], applicationActivities: nil)
    }

    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

struct AcademyWebView: UIViewRepresentable {
    @ObservedObject var controller: AcademyController

    func makeUIView(context: Context) -> WKWebView { controller.webView }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
