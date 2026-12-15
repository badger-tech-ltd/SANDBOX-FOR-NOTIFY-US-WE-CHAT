
/* NotifyUs PWA Installation */

document.addEventListener("DOMContentLoaded", () => {
    const installButton = document.getElementById("installAppBtn");

    if (!installButton) return;

    let deferredPrompt = null;

    const installedKey = "notifyus_pwa_installed";

    function isInstalled() {
        return (
            window.matchMedia("(display-mode: standalone)").matches ||
            window.matchMedia("(display-mode: fullscreen)").matches ||
            navigator.standalone === true ||
            localStorage.getItem(installedKey) === "true"
        );
    }

    function hideInstallButton() {
        installButton.hidden = true;
    }

    // Hide the button if NotifyUs is already installed.
    if (isInstalled()) {
        hideInstallButton();
        return;
    }

    // Show the small button in the browser.
    installButton.hidden = false;

    // Capture the browser's native installation prompt.
    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredPrompt = event;
    });

    // Handle installation button clicks.
    installButton.addEventListener("click", async () => {

        if (isInstalled()) {
            hideInstallButton();
            return;
        }

        // Native installation on supported browsers.
        if (deferredPrompt) {
            deferredPrompt.prompt();

            const result = await deferredPrompt.userChoice;

            if (result.outcome === "accepted") {
                installButton.textContent = "Installing...";
            }

            deferredPrompt = null;
            return;
        }

        // iPhone and iPad installation instructions.
        if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
            alert(
                "Install NotifyUs on your device:\n\n" +
                "1. Open NotifyUs in Safari.\n" +
                "2. Tap the Share button.\n" +
                "3. Select Add to Home Screen.\n" +
                "4. Tap Add."
            );
            return;
        }

        // Fallback for browsers without a native prompt.
        alert(
            "To install NotifyUs, open your browser menu " +
            "and select Install App or Add to Home Screen."
        );
    });

    // Browser confirms that installation has completed.
    window.addEventListener("appinstalled", () => {
        localStorage.setItem(installedKey, "true");
        hideInstallButton();
        deferredPrompt = null;
    });

    // Hide when the application enters standalone mode.
    window.matchMedia("(display-mode: standalone)")
        .addEventListener("change", event => {
            if (event.matches) {
                hideInstallButton();
            }
        });
});
