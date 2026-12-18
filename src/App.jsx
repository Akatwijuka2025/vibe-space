

import React, { useEffect, useRef, useState } from "react";
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { auth, db, firebaseConfigError } from "./firebase";
import { startCallRoom } from "./webrtcCall";
import Chat from "./Chat";

const OWNER_EMAIL = "akatwijukaronald6@gmail.com";
const DEFAULT_TRADE_ITEMS = [
  { id: "starter-keyboard", name: "75% Mechanical Keyboard", tag: "Hardware", price: "145", status: "Available" },
  { id: "starter-relay-kit", name: "Webhook Relay Kit", tag: "Tooling", price: "49", status: "Available" },
];

export default function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const currentUser = authUser?.email?.toLowerCase() || "";
  const isOwner = authUser?.emailVerified === true && currentUser === OWNER_EMAIL;
  const [activeChatUser, setActiveChatUser] = useState("alex256");

  const [callStatus, setCallStatus] = useState("");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [callRoomId, setCallRoomId] = useState("");

  const [activeTab, setActiveTab] = useState("inbox"); // "inbox" | "calls" | "people" | "trade"
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);

  const [tradeItems, setTradeItems] = useState([]);
  const [tradeLoading, setTradeLoading] = useState(true);
  const [tradeError, setTradeError] = useState("");
  const [isSavingTrade, setIsSavingTrade] = useState(false);
  const [itemName, setItemName] = useState("");
  const [itemTag, setItemTag] = useState("Hardware");
  const [itemPrice, setItemPrice] = useState("");
  const [adCopied, setAdCopied] = useState(false);

  const tradeSeedAttemptedRef = useRef(false);
  const callCleanupRef = useRef(null);
  const callGenerationRef = useRef(0);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const contacts = ["alex256", "sam789", "mia101"];

  useEffect(() => {
    if (!auth) {
      setAuthError(firebaseConfigError);
      setAuthLoading(false);
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        setAuthUser(user);
        setAuthLoading(false);
        setAuthError("");
      },
      (error) => {
        console.error("Authentication state error:", error);
        setAuthUser(null);
        setAuthError("Could not check your sign-in. Please reload and try again.");
        setAuthLoading(false);
      }
    );
    getRedirectResult(auth).catch((error) => {
      console.error("Google sign-in redirect failed:", error);
      setAuthError("Google sign-in failed. Check the Firebase provider and authorized domain.");
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authUser) {
      setTradeItems([]);
      setTradeLoading(false);
      return;
    }

    setTradeLoading(true);
    setTradeError("");
    tradeSeedAttemptedRef.current = false;
    const unsubscribe = onSnapshot(
      collection(db, "tradeItems"),
      (snapshot) => {
        setTradeItems(snapshot.docs.map((tradeDoc) => ({
          id: tradeDoc.id,
          ...tradeDoc.data(),
        })));
        setTradeLoading(false);

        if (isOwner && snapshot.empty && !tradeSeedAttemptedRef.current) {
          tradeSeedAttemptedRef.current = true;
          const batch = writeBatch(db);
          DEFAULT_TRADE_ITEMS.forEach(({ id, ...item }) => {
            batch.set(doc(db, "tradeItems", id), {
              ...item,
              createdAt: serverTimestamp(),
            });
          });
          void batch.commit().catch((error) => {
            console.error("Failed to initialize trade catalog:", error);
            setTradeError("Could not initialize the Trade Desk. Check your Firestore rules.");
          });
        }
      },
      (error) => {
        console.error("Trade catalog listener error:", error);
        setTradeError("Could not load trade items. Check your Firestore rules.");
        setTradeLoading(false);
      }
    );

    return unsubscribe;
  }, [authUser, isOwner]);

  const handleGoogleSignIn = async () => {
    if (!auth) return;
    setAuthError("");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Google sign-in failed:", error);
      if (error.code === "auth/popup-blocked") {
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectError) {
          console.error("Google sign-in redirect failed:", redirectError);
        }
      }
      setAuthError(
        error.code === "auth/api-key-not-valid"
          ? "The Firebase API key is invalid. Update .env.local with the current web app config."
          : "Google sign-in failed. Check that Google is enabled in Firebase Authentication."
      );
    }
  };

  const handleSignOut = async () => {
    if (!auth) return;
    setAuthError("");
    callGenerationRef.current += 1;
    if (typeof callCleanupRef.current === "function") {
      callCleanupRef.current();
      callCleanupRef.current = null;
    }
    setCallRoomId("");
    setIsVideoCall(false);
    setCallStatus("");
    setActiveTab("inbox");
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error("Sign-out failed:", error);
      setAuthError("Could not sign out. Please try again.");
    }
  };

  const addTradeItem = async (e) => {
    e.preventDefault();
    if (!isOwner || isSavingTrade) return;
    const trimmedName = itemName.trim();
    const trimmedPrice = itemPrice.trim();
    if (!trimmedName || !trimmedPrice) return;

    setIsSavingTrade(true);
    setTradeError("");
    try {
      const itemRef = doc(collection(db, "tradeItems"));
      await setDoc(itemRef, {
        name: trimmedName,
        tag: itemTag.trim() || "General",
        price: trimmedPrice,
        status: "Available",
        createdAt: serverTimestamp(),
      });
      setItemName("");
      setItemPrice("");
    } catch (error) {
      console.error("Failed to save trade item:", error);
      setTradeError("Could not save this item. Check your connection and Firestore rules.");
    } finally {
      setIsSavingTrade(false);
    }
  };

  const toggleTradeStatus = async (id) => {
    if (!isOwner) return;
    const item = tradeItems.find((tradeItem) => tradeItem.id === id);
    if (!item) return;
    setTradeError("");
    try {
      await updateDoc(doc(db, "tradeItems", id), {
        status: item.status === "Available" ? "Traded" : "Available",
      });
    } catch (error) {
      console.error("Failed to update trade item:", error);
      setTradeError("Could not update this item. Check your connection and Firestore rules.");
    }
  };

  const removeTradeItem = async (id) => {
    if (!isOwner) return;
    setTradeError("");
    try {
      await deleteDoc(doc(db, "tradeItems", id));
    } catch (error) {
      console.error("Failed to remove trade item:", error);
      setTradeError("Could not remove this item. Check your connection and Firestore rules.");
    }
  };

  const copyTradeAd = async () => {
    if (!isOwner) return;
    const lines = tradeItems
      .filter((item) => item.status === "Available")
      .map((item) => `- [${item.tag}] ${item.name} — $${item.price}`);
    const adText = [
      `Dev Trade Desk (${currentUser}) — Online Trading`,
      ...lines,
      "DM in Vibe Space to trade or inquire.",
    ].join("\n");

    try {
      await navigator.clipboard.writeText(adText);
      setAdCopied(true);
      setTimeout(() => setAdCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy trade ad:", err);
    }
  };

  const endCall = () => {
    callGenerationRef.current += 1;
    if (typeof callCleanupRef.current === "function") {
      callCleanupRef.current();
      callCleanupRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setCallRoomId("");
    setIsVideoCall(false);
    setCallStatus("Call ended");
  };

  const beginCall = async (videoEnabled) => {
    if (!activeChatUser || !currentUser) return;

    const callGeneration = ++callGenerationRef.current;
    if (typeof callCleanupRef.current === "function") {
      callCleanupRef.current();
      callCleanupRef.current = null;
    }

    const roomId = [currentUser, activeChatUser].sort().join("_");
    setCallRoomId(roomId);
    setIsVideoCall(videoEnabled);
    setCallStatus(
      videoEnabled
        ? `Video call started with ${activeChatUser}`
        : `Voice call started with ${activeChatUser}`
    );

    try {
      const cleanup = await startCallRoom(
        db,
        roomId,
        videoEnabled,
        localVideoRef,
        remoteVideoRef,
        (remoteStream) => {
          if (remoteVideoRef.current && remoteStream) {
            remoteVideoRef.current.srcObject = remoteStream;
          }
        }
      );
      if (callGenerationRef.current !== callGeneration) {
        cleanup();
        return;
      }
      callCleanupRef.current = cleanup;
    } catch (err) {
      if (callGenerationRef.current !== callGeneration) return;
      console.error("Failed to start call:", err);
      setCallStatus("Could not start call (check mic/camera or Firestore)");
      setCallRoomId("");
      setIsVideoCall(false);
    }
  };

  useEffect(() => {
    return () => {
      callGenerationRef.current += 1;
      if (typeof callCleanupRef.current === "function") {
        callCleanupRef.current();
        callCleanupRef.current = null;
      }
    };
  }, []);

  if (authLoading) {
    return (
      <div className="auth-screen">
        <section className="auth-card" aria-live="polite">
          <h1>Vibe Space</h1>
          <p>Checking your sign-in...</p>
        </section>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="auth-screen">
        <section className="auth-card">
          <h1>Vibe Space</h1>
          <p>{auth ? "Sign in with Google to continue." : "Firebase configuration is required."}</p>
          {authError && <p className="chat-error" role="alert">{authError}</p>}
          <button
            type="button"
            className="auth-button"
            disabled={!auth}
            onClick={handleGoogleSignIn}
          >
            Continue with Google
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="vibe-shell">
      <header className="vibe-topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Menu"
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          ☰
        </button>

        <button
          type="button"
          className={`pill-btn ${isAvailable ? "is-online" : "is-away"}`}
          onClick={() => setIsAvailable((prev) => !prev)}
        >
          {isAvailable ? "Available" : "Away"}
        </button>

        <button
          type="button"
          className={`nav-btn ${activeTab === "inbox" ? "active" : ""}`}
          onClick={() => setActiveTab("inbox")}
        >
          Inbox
        </button>

        <button
          type="button"
          className={`nav-btn ${activeTab === "calls" ? "active" : ""}`}
          onClick={() => setActiveTab("calls")}
        >
          Calls
        </button>

        <button
          type="button"
          className={`nav-btn ${activeTab === "people" ? "active" : ""}`}
          onClick={() => setActiveTab("people")}
        >
          People
        </button>

        {isOwner && (
          <button
            type="button"
            className={`nav-btn ${activeTab === "trade" ? "active" : ""}`}
            onClick={() => setActiveTab("trade")}
          >
            Trade
          </button>
        )}

        <div className="plus-wrap">
          <button
            type="button"
            className="icon-btn plus-btn"
            aria-label="New action"
            title="New chat, trade item, or call"
            onClick={() => setPlusMenuOpen((prev) => !prev)}
          >
            +
          </button>

          {plusMenuOpen && (
            <div className="plus-menu">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("inbox");
                  setPlusMenuOpen(false);
                }}
              >
                New message
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("trade");
                    setPlusMenuOpen(false);
                  }}
                >
                  Tag trade item
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  beginCall(false);
                }}
              >
                Voice call
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlusMenuOpen(false);
                  beginCall(true);
                }}
              >
                Video call
              </button>
            </div>
          )}
        </div>

        <button type="button" className="nav-btn" onClick={handleSignOut}>
          Sign out
        </button>
      </header>

      {drawerOpen && (
        <aside className="vibe-drawer">
          <div className="drawer-title">Vibe Space</div>
          <p className="drawer-meta">Signed in as {currentUser}</p>
          <button
            type="button"
            className="drawer-item"
            onClick={() => {
              setActiveTab("inbox");
              setDrawerOpen(false);
            }}
          >
            Inbox
          </button>
          <button
            type="button"
            className="drawer-item"
            onClick={() => {
              setActiveTab("calls");
              setDrawerOpen(false);
            }}
          >
            Calls
          </button>
          <button
            type="button"
            className="drawer-item"
            onClick={() => {
              setActiveTab("people");
              setDrawerOpen(false);
            }}
          >
            People
          </button>
          {isOwner && (
            <button
              type="button"
              className="drawer-item"
              onClick={() => {
                setActiveTab("trade");
                setDrawerOpen(false);
              }}
            >
              Trade (Dev Only)
            </button>
          )}
          <button
            type="button"
            className="drawer-item"
            onClick={handleSignOut}
          >
            Sign out
          </button>
        </aside>
      )}

      {authError && <div className="call-banner" role="alert">{authError}</div>}
      {callStatus && <div className="call-banner">{callStatus}</div>}

      {callRoomId && (
        <div className="call-stage">
          <div className="video-grid">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={isVideoCall ? "video-tile" : "video-hidden"}
            />
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={isVideoCall ? "video-tile" : "video-hidden"}
            />
          </div>
          <button type="button" className="end-call-btn" onClick={endCall}>
            End call
          </button>
        </div>
      )}

      <main className="vibe-body">
        {activeTab === "trade" && isOwner && (
          <section className="panel-card">
            <div className="trade-header">
              <div>
                <h3>Trade Desk</h3>
                <small>Owner account: {currentUser}</small>
              </div>
              <button type="button" className="nav-btn active" onClick={copyTradeAd}>
                {adCopied ? "Ad Copied" : "Copy Trade Ad"}
              </button>
            </div>

            <form className="trade-form" onSubmit={addTradeItem}>
              <input
                type="text"
                placeholder="Item name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
              <input
                type="text"
                placeholder="Tag (e.g. Hardware)"
                value={itemTag}
                onChange={(e) => setItemTag(e.target.value)}
              />
              <input
                type="text"
                placeholder="Price"
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
              />
              <button type="submit" disabled={isSavingTrade}>
                {isSavingTrade ? "Saving..." : "Add Item"}
              </button>
            </form>

            {tradeError && <p className="chat-error" role="alert">{tradeError}</p>}
            <div className="trade-list">
              {tradeLoading ? (
                <p className="chat-empty">Loading trade items...</p>
              ) : tradeItems.length === 0 ? (
                <p className="chat-empty">No trade items yet.</p>
              ) : tradeItems.map((item) => (
                <div key={item.id} className="trade-row">
                  <div>
                    <strong>{item.name}</strong>
                    <div className="trade-meta">
                      <span className="trade-tag">{item.tag}</span>
                      <span>${item.price}</span>
                      <span>{item.status}</span>
                    </div>
                  </div>
                  <div className="trade-actions">
                    <button type="button" onClick={() => toggleTradeStatus(item.id)}>
                      {item.status === "Available" ? "Mark Traded" : "Relist"}
                    </button>
                    <button type="button" onClick={() => removeTradeItem(item.id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "people" && (
          <section className="panel-card">
            <h3>People</h3>
            <div className="contact-list">
              {contacts.map((person) => (
                <button
                  key={person}
                  type="button"
                  className={`contact-row ${
                    activeChatUser === person ? "selected" : ""
                  }`}
                  onClick={() => {
                    setActiveChatUser(person);
                    setActiveTab("inbox");
                  }}
                >
                  <span>{person}</span>
                  <small>{activeChatUser === person ? "Active" : "Message"}</small>
                </button>
              ))}
            </div>
          </section>
        )}

        {activeTab === "calls" && (
          <section className="panel-card">
            <h3>Calls with {activeChatUser}</h3>
            <div className="call-actions-row">
              <button type="button" onClick={() => beginCall(false)}>
                Voice call
              </button>
              <button type="button" onClick={() => beginCall(true)}>
                Video call
              </button>
              {callRoomId && (
                <button type="button" onClick={endCall}>
                  End call
                </button>
              )}
            </div>
          </section>
        )}

        {activeTab === "inbox" && (
          <Chat
            currentUser={currentUser}
            activeChatUser={activeChatUser}
            onStartCall={beginCall}
          />
        )}
      </main>
    </div>
  );
}


