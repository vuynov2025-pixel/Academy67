import XCTest

final class Academy67UITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    func testBoardAndNativeSettings() {
        let app = XCUIApplication()
        app.launchArguments += ["--academy-screen", "board"]
        app.launch()
        let settings = app.buttons["academy-native-settings"]
        XCTAssertTrue(settings.waitForExistence(timeout: 20), "Не загрузилась нативная панель")
        let web = app.webViews.firstMatch
        let board = web.staticTexts["Доска (демо)"].firstMatch
        XCTAssertTrue(board.waitForExistence(timeout: 12), "Не открылась доска из ресурсов приложения")

        settings.tap()
        let done = web.buttons["Готово"].firstMatch
        XCTAssertTrue(done.waitForExistence(timeout: 8), "Нативная кнопка не открыла экран настроек")
        let setup = web.descendants(matching: .any)["Выключить всё движение и эффекты"].firstMatch
        XCTAssertTrue(setup.exists, "Нет общего выключателя эффектов")
        done.tap()
        XCTAssertTrue(board.exists)
    }
}
