
/* NotifyUs PWA Installation */

document.addEventListener("DOMContentLoaded", () => {
    const installButton = document.getElementById("installAppBtn");

    if (!installButton) return;

    let deferredPrompt = null;

    function isInstalled() {
        return (
            window.matchMedia("(display-mode: standalone)").matches ||
            window.matchMedia("(display-mode: fullscreen)").matches ||
            navigator.standalone === true
        );
    }

    function hideInstallButton() {
        installButton.hidden = true;
    }

    // Only hide when actually running as an installed app.
    if (isInstalled()) {
        hideInstallButton();
        return;
    }

    // Show the button on normal browser pages.
    installButton.hidden = false;

    // Capture the browser installation prompt.
    window.addEventListener("beforeinstallprompt", event => {
        event.preventDefault();
        deferredPrompt = event;
        installButton.hidden = false;
    });

    // Handle installation button clicks.
    installButton.addEventListener("click", async () => {

        if (isInstalled()) {
            hideInstallButton();
            return;
        }

        if (deferredPrompt) {
            const promptEvent = deferredPrompt;
            deferredPrompt = null;

            try {
                await promptEvent.prompt();

                const result = await promptEvent.userChoice;

                if (result.outcome === "accepted") {
                    installButton.textContent = "Installing...";
                }
            } catch (error) {
                console.error("Installation error:", error);
            }

            return;
        }

        // iPhone and iPad instructions.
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

        alert(
            "To install NotifyUs, open your browser menu " +
            "and select Install App or Add to Home Screen."
        );
    });

    // Confirm successful installation.
    window.addEventListener("appinstalled", () => {
        hideInstallButton();
        deferredPrompt = null;
    });

    // Hide the button when running as an installed app.
    window.matchMedia("(display-mode: standalone)")
        .addEventListener("change", event => {
            if (event.matches) {
                hideInstallButton();
            }
        });
});
