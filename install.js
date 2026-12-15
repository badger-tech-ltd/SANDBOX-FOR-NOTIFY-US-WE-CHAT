
/* Notify Us We Chat - PWA Installation */

document.addEventListener("DOMContentLoaded", () => {

    const installButton = document.getElementById("installAppBtn");

    if (!installButton) return;

    let deferredPrompt = null;

    // Always keep the installation button available.
    installButton.hidden = false;

    // Capture Chrome/Edge native installation prompt.
    window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault();
        deferredPrompt = event;
    });

    // Handle installation button clicks.
    installButton.addEventListener("click", async () => {

        // Use the browser's native installation prompt.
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
                console.error("NotifyUs installation error:", error);
            }

            return;
        }

        // iPhone and iPad instructions.
        if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
            alert(
                "Install Notify Us We Chat:\n\n" +
                "1. Open Notify Us We Chat in Safari.\n" +
                "2. Tap the Share button.\n" +
                "3. Select Add to Home Screen.\n" +
                "4. Tap Add."
            );
            return;
        }

        // Android and other browser fallback.
        alert(
            "To install Notify Us We Chat:\n\n" +
            "Open your browser menu and select " +
            "Install App or Add to Home Screen, if available."
        );
    });

    // Keep the button visible even after installation.
    window.addEventListener("appinstalled", () => {
        deferredPrompt = null;
        installButton.hidden = false;
        installButton.textContent = "Install App";
    });

});
