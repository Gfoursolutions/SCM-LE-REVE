document.addEventListener("DOMContentLoaded", () => {
    const languageSelect = document.getElementById("languageSelect");
    const saveLanguageBtn = document.getElementById("saveLanguageBtn");

    const fullNameInput = document.getElementById("fullName");
    const usernameInput = document.getElementById("username");
    const accountRoleInput = document.getElementById("accountRole");

    const logoutBtn = document.getElementById("logoutBtn");

    // Load saved language
    const savedLanguage = localStorage.getItem("systemLanguage") || "en";

    if (languageSelect) {
        languageSelect.value = savedLanguage;
    }

    // Load account information
    const loggedInUser = localStorage.getItem("loggedInUser");

    if (loggedInUser) {
        try {
            const user = JSON.parse(loggedInUser);

            if (fullNameInput) {
                fullNameInput.value = user.full_name || "";
            }

            if (usernameInput) {
                usernameInput.value = user.username || "";
            }

            if (accountRoleInput) {
                accountRoleInput.value = user.role || "";
            }

        } catch (error) {
            console.error("Could not load account information:", error);
        }
    }

    // Save language preference
   
if (saveLanguageBtn) {
    saveLanguageBtn.addEventListener("click", () => {
        const selectedLanguage = languageSelect.value;

        localStorage.setItem("systemLanguage", selectedLanguage);

        if (typeof applyLanguage === "function") {
            applyLanguage();
        }

        alert("Language preference saved successfully.");
    });
}



    // Logout
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            const confirmLogout = confirm("Are you sure you want to log out?");

            if (confirmLogout) {
                localStorage.removeItem("loggedInUser");
                window.location.href = "index.html";
            }
        });
    }
});
