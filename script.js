const SUPABASE_URL = "https://vsdunnvqtteqotjuinki.supabase.co";
const SUPABASE_KEY = "sb_publishable_xLAX65yZ4ozYB2MkUYDDFA_fwxFLX-p";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
    }
});

document.addEventListener("DOMContentLoaded", async function () {

    const overlay = document.getElementById("popupOverlay");
    const title = document.getElementById("popupTitle");
    const closeButton = document.getElementById("popupClose");
    const loginSection = document.getElementById("loginSection");
    const bookingFormContainer = document.getElementById("bookingFormContainer");
    const googleLoginBtn = document.getElementById("googleLoginBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const userEmailDisplay = document.getElementById("userEmailDisplay");

    if (!overlay || !title || !closeButton) return;

    function updateAuthUI(sessionOrUser) {
        const user = sessionOrUser && sessionOrUser.user
            ? sessionOrUser.user
            : sessionOrUser;

        if (user && user.email) {
            if (loginSection) loginSection.style.display = "none";
            if (bookingFormContainer) bookingFormContainer.style.display = "block";
            if (userEmailDisplay) userEmailDisplay.textContent = "Logged in as: " + user.email;
        } else {
            if (loginSection) loginSection.style.display = "block";
            if (bookingFormContainer) bookingFormContainer.style.display = "none";
            if (userEmailDisplay) userEmailDisplay.textContent = "";
        }
    }

    async function getActiveUser() {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session && session.user) {
            return session.user;
        }
        const { data: { user } } = await supabaseClient.auth.getUser();
        return user || null;
    }

    function clearOAuthHash() {
        if (window.location.hash && (
            window.location.hash.includes("access_token") ||
            window.location.hash.includes("refresh_token") ||
            window.location.hash.includes("error=")
        )) {
            window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
            return true;
        }
        return false;
    }

    // Check session on page load (Handles redirect back from Google OAuth)
    const hadOAuthHash = clearOAuthHash();
    const initialUser = await getActiveUser();
    updateAuthUI(initialUser);

    if (initialUser && hadOAuthHash) {
        openPopup("Buy Your Slot");
    }

    // Listen for real-time auth state changes
    supabaseClient.auth.onAuthStateChange(async (event, session) => {
        const hashCleaned = clearOAuthHash();
        if (session && session.user) {
            updateAuthUI(session.user);
            if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && hashCleaned) {
                openPopup("Buy Your Slot");
            }
        } else if (event === "SIGNED_OUT") {
            updateAuthUI(null);
        } else {
            const fallbackUser = await getActiveUser();
            updateAuthUI(fallbackUser);
        }
    });

    // Google Login Trigger
    if (googleLoginBtn) {
        googleLoginBtn.addEventListener("click", async function () {
            const cleanRedirectUrl = window.location.origin + window.location.pathname;
            const { error } = await supabaseClient.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: cleanRedirectUrl
                }
            });
            if (error) {
                alert("Login Error: " + error.message);
            }
        });
    }

    // Logout Trigger
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async function () {
            await supabaseClient.auth.signOut();
            updateAuthUI(null);
        });
    }

    // OPEN POPUP
    async function openPopup(name) {
        title.textContent = name;

        if (name === "Buy Your Slot") {
            const currentUser = await getActiveUser();
            updateAuthUI(currentUser);
        } else {
            // Hide login and form for other popups (Terms, Privacy, etc.)
            if (loginSection) loginSection.style.display = "none";
            if (bookingFormContainer) bookingFormContainer.style.display = "none";
        }

        overlay.style.display = "flex";
    }

    function closePopup() {
        overlay.style.display = "none";
    }

    // Navigation triggers
    document.querySelectorAll(".nav a").forEach(function (link) {
        if (link.textContent.trim() === "Terms & Conditions") {
            link.addEventListener("click", function (e) {
                e.preventDefault();
                openPopup("Terms & Conditions");
            });
        }
        if (link.textContent.trim() === "Privacy Policy") {
            link.addEventListener("click", function (e) {
                e.preventDefault();
                openPopup("Privacy Policy");
            });
        }
    });

    const activeLink = document.querySelector(".active-link");
    if (activeLink) {
        activeLink.addEventListener("click", function (e) {
            e.preventDefault();
            openPopup("My Active Campaign");
        });
    }

    const buyButton = document.querySelector(".buy-button");
    if (buyButton) {
        buyButton.addEventListener("click", function (e) {
            e.preventDefault();
            openPopup("Buy Your Slot");
        });
    }

    closeButton.addEventListener("click", closePopup);
    overlay.addEventListener("click", function (e) {
        if (e.target === overlay) closePopup();
    });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closePopup();
    });

    // SAVE BOOKING TO EXISTING `buysecond_records` TABLE
    const paymentButton = document.querySelector(".payment-button");
    if (paymentButton) {
        paymentButton.addEventListener("click", async function () {
            const inputs = document.querySelectorAll(".booking-input");
            const agreement = document.getElementById("bookingAgreement");

            if (!agreement.checked) {
                alert("Please agree to the policy first.");
                return;
            }

            const currentUser = await getActiveUser();
            if (!currentUser) {
                alert("Please login first!");
                return;
            }

            const slotTime = inputs[0].value;
            const mediaFile = inputs[1].files[0] ? inputs[1].files[0].name : "";
            const targetUrl = inputs[2].value;
            const durationSec = parseInt(inputs[3].value) || 10;
            const brandName = inputs[4].value;
            const unifiedToken = "TOKEN-" + Math.floor(100000 + Math.random() * 900000);
            const userId = currentUser.id;
            const userEmail = currentUser.email;

            const { error } = await supabaseClient
                .from("buysecond_records")
                .insert([
                    {
                        slot_time: slotTime,
                        file_url: mediaFile,
                        target_url: targetUrl,
                        duration_second: durationSec,
                        brand_name: brandName,
                        unified_token: unifiedToken,
                        user_id: userId,
                        user_email: userEmail,
                        status: "pending"
                    }
                ]);

            if (error) {
                alert("Error saving data: " + error.message);
            } else {
                alert("Booking saved successfully in database!");
                closePopup();
            }
        });
    }
});