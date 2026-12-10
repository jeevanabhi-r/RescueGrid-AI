const status = document.getElementById("cloudStatus");
const pendingKey = "rescuegrid-pending-cloud-save";

function wasPending() {
  try {
    return localStorage.getItem(pendingKey) === "yes";
  } catch {
    return false;
  }
}

function markDirty(value) {
  dirty = value;
  try {
    if (value) localStorage.setItem(pendingKey, "yes");
    else localStorage.removeItem(pendingKey);
  } catch {
    // The in-memory flag still tracks edits during this visit.
  }
}
let ref,
  setDoc,
  ready = false,
  dirty = wasPending(),
  timer,
  pending = false,
  connecting = false;
let restoring = false;
function message(t) {
  status.textContent = t;
}
function snapshot() {
  return JSON.stringify(Mission.snapshot().state);
}
let last = snapshot();
Mission.subscribe(() => {
  if (restoring) return;
  const now = snapshot();
  if (now !== last) {
    last = now;
    markDirty(true);
    if (ready) {
      clearTimeout(timer);
      timer = setTimeout(save, 500);
    }
  }
});
async function save() {
  if (!ready || !dirty || pending) return;
  pending = true;
  dirty = false;
  const state = JSON.parse(snapshot());
  try {
    message("Saving mission to Firebase…");
    await setDoc(ref, { state, updatedAt: Date.now() });
    if (!dirty) markDirty(false);
    message("Firebase connected · Mission saved");
  } catch (e) {
    dirty = true;
    message("Cloud save failed · Local copy retained · Retry");
  } finally {
    pending = false;
    if (dirty && snapshot() !== JSON.stringify(state))
      timer = setTimeout(save, 500);
  }
}
async function connect() {
  if (connecting || pending) return;
  if (ready) {
    await save();
    return;
  }
  connecting = true;
  message("Connecting to Firebase…");
  try {
    const [appSdk, authSdk, dbSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js"),
    ]);
    const app = appSdk.initializeApp({
      apiKey: "AIzaSyBwcc3dfu-FKTuyg0PYj2SwPgJd9x2mTo8",
      authDomain: "rescuegrid-ai-3834e.firebaseapp.com",
      projectId: "rescuegrid-ai-3834e",
      appId: "1:899054222810:web:263cb2009e9eac1c2294e3",
    });
    const auth = authSdk.getAuth(app);
    await auth.authStateReady();
    const user =
      auth.currentUser || (await authSdk.signInAnonymously(auth)).user;
    const db = dbSdk.getFirestore(app);
    ref = dbSdk.doc(db, "users", user.uid, "missions", "current");
    setDoc = dbSdk.setDoc;
    const remote = await dbSdk.getDocFromServer(ref);
    if (remote.exists() && !dirty) {
      const data = remote.data().state;
      restoring = true;
      try {
        markDirty(!Mission.restore(data));
        last = snapshot();
      } finally {
        restoring = false;
      }
    } else {
      dirty = true;
    }
    ready = true;
    message("Firebase connected · Private guest mission");
    await save();
  } catch (e) {
    message(
      "Firebase unavailable · Local mode · " + (e.code || "connection error"),
    );
  } finally {
    connecting = false;
  }
}
document.getElementById("cloudRetry").onclick = connect;
connect();
