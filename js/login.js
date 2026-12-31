// ==========================================
// LA REVE - LOGIN SYSTEM
// ==========================================

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const loginBtn = document.getElementById("loginButton");
const errorMessage = document.getElementById("loginMessage");

// LOGIN
loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    errorMessage.textContent = "";

    loginBtn.disabled = true;
    loginBtn.textContent = "Signing in...";

    try {

        // 1. Authenticate with Supabase
        const { data: authData, error: authError } =
            await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });

        if (authError) throw authError;

        // 2. Get user profile
        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("*")
                .eq("id", authData.user.id)
                .single();

        if (profileError || !profile) {
            await supabaseClient.auth.signOut();
            throw new Error("User profile not found.");
        }

        // 3. Check account status
        if (!profile.is_active) {
            await supabaseClient.auth.signOut();
            throw new Error("Your account is inactive.");
        }

        // 4. Save user information
        localStorage.setItem("loggedInUser", JSON.stringify({
            id: authData.user.id,
            email: authData.user.email,
            full_name: profile.full_name,
            username: profile.username,
            role: profile.role
        }));

        // 5. Redirect
       const firstPage = {
    owner: "dashboard.html",
    accountant: "invoices.html",
    workshop_viewer: "workshops.html",
    general_viewer: "dashboard.html"
};

window.location.href = firstPage[profile.role] || "index.html";

    } catch (error) {

        console.error("Login error:", error);

        errorMessage.textContent = error.message;

    } finally {

        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";

    }

});