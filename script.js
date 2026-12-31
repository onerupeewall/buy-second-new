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

    const viewportStage = document.getElementById("viewportStage");
    const desktopCanvas = document.getElementById("desktopCanvas");

    function fitDesktopLayoutOnMobile() {
        if (!viewportStage || !desktopCanvas) return;
        const designWidth = 1080;
        const availableWidth = document.documentElement.clientWidth || window.innerWidth;
        const scale = Math.min(1, availableWidth / designWidth);
        const scaledWidth = designWidth * scale;
        const offsetX = Math.max(0, (availableWidth - scaledWidth) / 2);

        desktopCanvas.style.transform = `translate3d(${offsetX}px, 0, 0) scale(${scale})`;
        const scaledHeight = Math.ceil(desktopCanvas.scrollHeight * scale);
        viewportStage.style.height = `${scaledHeight}px`;
    }

    fitDesktopLayoutOnMobile();
    window.addEventListener("resize", fitDesktopLayoutOnMobile, { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(fitDesktopLayoutOnMobile, 120));

    const heroImg = document.querySelector(".hero img");
    if (heroImg) {
        if (heroImg.complete) fitDesktopLayoutOnMobile();
        heroImg.addEventListener("load", fitDesktopLayoutOnMobile, { once: true });
    }

    if (typeof ResizeObserver === "function" && desktopCanvas) {
        const ro = new ResizeObserver(() => requestAnimationFrame(fitDesktopLayoutOnMobile));
        ro.observe(desktopCanvas);
    }

    document.querySelectorAll('.nav-pill[href^="#"]').forEach(link => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".nav-pill").forEach(p => p.classList.remove("active"));
            link.classList.add("active");
            requestAnimationFrame(fitDesktopLayoutOnMobile);
        });
    });

    const overlay = document.getElementById("popupOverlay");
    const title = document.getElementById("popupTitle");
    const closeButton = document.getElementById("popupClose");
    const infoModalBody = document.getElementById("infoModalBody");
    const loginSection = document.getElementById("loginSection");
    const bookingFormContainer = document.getElementById("bookingFormContainer");
    const googleLoginBtn = document.getElementById("googleLoginBtn");
    const logoutBtn = document.getElementById("logoutBtn");
    const userEmailDisplay = document.getElementById("userEmailDisplay");
    const durationInput = document.getElementById("durationInput");
    const totalAmountDisplay = document.getElementById("totalAmountDisplay");

    if (!overlay || !title || !closeButton) return;

    function updateTotalPrice() {
        const secs = Math.max(1, parseInt(durationInput?.value, 10) || 10);
        if (totalAmountDisplay) {
            totalAmountDisplay.textContent = "₹" + (secs * 10);
        }
    }

    durationInput?.addEventListener("input", updateTotalPrice);
    updateTotalPrice();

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
        if (session && session.user) return session.user;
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

    const hadOAuthHash = clearOAuthHash();
    const initialUser = await getActiveUser();
    updateAuthUI(initialUser);

    if (initialUser && hadOAuthHash) {
        openPopup("Buy Your Slot");
    }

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

    googleLoginBtn?.addEventListener("click", async function () {
        const cleanRedirectUrl = window.location.origin + window.location.pathname;
        const { error } = await supabaseClient.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: cleanRedirectUrl }
        });
        if (error) alert("Login Error: " + error.message);
    });

    logoutBtn?.addEventListener("click", async function () {
        await supabaseClient.auth.signOut();
        updateAuthUI(null);
    });

    async function renderActiveCampaigns() {
        if (!infoModalBody) return;
        const user = await getActiveUser();
        if (!user) {
            infoModalBody.innerHTML = "Please sign in with Google to view your active campaigns.";
            return;
        }
        const { data, error } = await supabaseClient
            .from("buysecond_records")
            .select("brand_name, slot_time, duration_second, status, unified_token")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(10);

        if (error) {
            infoModalBody.textContent = "Could not load campaigns: " + error.message;
            return;
        }
        if (!data || !data.length) {
            infoModalBody.textContent = "No active slots booked yet.";
            return;
        }
        infoModalBody.innerHTML = data.map(row =>
            `<div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:8px;">
                <strong>${row.brand_name || "Untitled Ad"}</strong> · ${row.duration_second || 10}s · <span>${row.status || "pending"}</span>
                <div style="font-size:12px;color:#64748b;margin-top:4px;">Date: ${row.slot_time || "-"} · Token: ${row.unified_token || "-"}</div>
            </div>`
        ).join("");
    }

    async function openPopup(name) {
        title.textContent = name;

        if (name === "Buy Your Slot") {
            if (infoModalBody) infoModalBody.style.display = "none";
            const currentUser = await getActiveUser();
            updateAuthUI(currentUser);
        } else {
            if (loginSection) loginSection.style.display = "none";
            if (bookingFormContainer) bookingFormContainer.style.display = "none";
            if (infoModalBody) {
                infoModalBody.style.display = "block";
                if (name === "My Active Campaign") {
                    infoModalBody.textContent = "Loading...";
                    await renderActiveCampaigns();
                } else if (name === "Terms & Conditions") {
                    infoModalBody.textContent = "Violation of content guidelines results in immediate ad rejection and permanent forfeiture of funds with zero refund.";
                } else if (name === "Privacy Policy") {
                    infoModalBody.textContent = "Your account email and submitted campaign metadata are used only to manage your billboard slot bookings.";
                }
            }
        }

        overlay.style.display = "flex";
    }

    function closePopup() {
        overlay.style.display = "none";
    }

    document.querySelectorAll(".terms-link").forEach(el => {
        el.addEventListener("click", e => { e.preventDefault(); openPopup("Terms & Conditions"); });
    });
    document.querySelectorAll(".privacy-link").forEach(el => {
        el.addEventListener("click", e => { e.preventDefault(); openPopup("Privacy Policy"); });
    });
    document.querySelectorAll(".active-link").forEach(el => {
        el.addEventListener("click", e => { e.preventDefault(); openPopup("My Active Campaign"); });
    });

    document.querySelector(".buy-button")?.addEventListener("click", e => {
        e.preventDefault();
        openPopup("Buy Your Slot");
    });

    document.getElementById("openDashboardNav")?.addEventListener("click", e => {
        e.preventDefault();
        openPopup("My Active Campaign");
    });

    closeButton.addEventListener("click", closePopup);
    overlay.addEventListener("click", e => { if (e.target === overlay) closePopup(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closePopup(); });

    const paymentButton = document.querySelector(".payment-button");
    paymentButton?.addEventListener("click", async function () {
        const inputs = document.querySelectorAll(".booking-input");
        const agreement = document.getElementById("bookingAgreement");

        if (!agreement?.checked) {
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
        const durationSec = parseInt(inputs[3].value, 10) || 10;
        const brandName = inputs[4].value;
        const unifiedToken = "TOKEN-" + Math.floor(100000 + Math.random() * 900000);

        const { error } = await supabaseClient
            .from("buysecond_records")
            .insert([{
                slot_time: slotTime,
                file_url: mediaFile,
                target_url: targetUrl,
                duration_second: durationSec,
                brand_name: brandName,
                unified_token: unifiedToken,
                user_id: currentUser.id,
                user_email: currentUser.email,
                status: "pending"
            }]);

        if (error) {
            alert("Error saving data: " + error.message);
        } else {
            alert("Booking saved successfully in database!");
            closePopup();
        }
    });
});