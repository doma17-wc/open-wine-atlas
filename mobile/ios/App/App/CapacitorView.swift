import SwiftUI
import Capacitor

// An iPhone has no back button: a swipe from the left edge takes the steps the page keeps in its history (BACK in
// web/index.src.html), the same ones as the back button of Android and of a browser.
class AtlasViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        webView?.allowsBackForwardNavigationGestures = true
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        AtlasViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
