
import React, { useState, useEffect, useRef } from "react";
import { db } from "./firebase";
import {
  collection,
  doc,
  setDoc,
  getDoc,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import "./Chat.css";

export default function Chat() {
  // Current user profile persisted on this device
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem("vibe_user");
    return saved ? JSON.parse(saved) : null;
  });

  // Registration form state
  const [nameInput, setNameInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);

  // Contacts & active chat state
  const [contacts, setContacts] = useState([]);
  const [activeContact, setActiveContact] = useState(null);
  const [newContactHandle, setNewContactHandle] = useState("");
  const [contactError, setContactError] = useState("");
  const [isAddingContact, setIsAddingContact] = useState(false);

  // Messages state
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const messagesEndRef = useRef(null);

  // 1. Register or sign in with a unique @username in Firestore
  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError("");

    const cleanHandle = usernameInput.trim().toLowerCase().replace(/^@+/, "");
    const cleanName = nameInput.trim();

    if (!cleanName || cleanHandle.length < 3) {
      setAuthError("Enter your name and a username (at least 3 characters).");
      return;
    }

    setIsRegistering(true);
    try {
      const userRef = doc(db, "users", cleanHandle);
      const userSnap = await getDoc(userRef);

      const profile = {
        username: cleanHandle,
        displayName: userSnap.exists() ? userSnap.data().displayName : cleanName,
        updatedAt: serverTimestamp(),
      };

      await setDoc(userRef, profile, { merge: true });

      const localProfile = {
        username: cleanHandle,
        displayName: profile.displayName,
      };
      localStorage.setItem("vibe_user", JSON.stringify(localProfile));
      setCurrentUser(localProfile);
    } catch (err) {
      console.error("Registration error:", err);
      setAuthError("Could not connect to database. Check your connection.");
    } finally {
      setIsRegistering(false);
    }
  };

  // 2. Listen to saved contacts in Firestore so they sync across devices
  useEffect(() => {
    if (!currentUser) return;

    const contactsRef = collection(db, "users", currentUser.username, "contacts");
    const unsubscribe = onSnapshot(contactsRef, (snapshot) => {
      const loaded = snapshot.docs.map((d) => d.data());
      setContacts(loaded);
      if (!activeContact && loaded.length > 0) {
        setActiveContact(loaded[0]);
      }
    });

    return () => unsubscribe();
  }, [currentUser]);

  // 3. Look up another user by @username in Firestore and save them as a contact
  const handleAddContact = async (e) => {
    e.preventDefault();
    setContactError("");

    const targetHandle = newContactHandle.trim().toLowerCase().replace(/^@+/, "");
    if (!targetHandle) return;

    if (targetHandle === currentUser.username) {
      setContactError("You cannot add yourself.");
      return;
    }

    setIsAddingContact(true);
    try {
      const targetRef = doc(db, "users", targetHandle);
      const targetSnap = await getDoc(targetRef);

      if (!targetSnap.exists()) {
        setContactError(`@${targetHandle} not found. Ask them to sign in first!`);
        return;
      }

      const targetData = targetSnap.data();

      // Save contact to current user's contact list in Firestore
      await setDoc(
        doc(db, "users", currentUser.username, "contacts", targetHandle),
        {
          username: targetData.username,
          displayName: targetData.displayName,
          addedAt: serverTimestamp(),
        }
      );

      // Also add current user to the recipient's contact list so they see incoming chats
      await setDoc(
        doc(db, "users", targetHandle, "contacts", currentUser.username),
        {
          username: currentUser.username,
          displayName: currentUser.displayName,
          addedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setActiveContact({
        username: targetData.username,
        displayName: targetData.displayName,
      });
      setNewContactHandle("");
    } catch (err) {
      console.error("Add contact error:", err);
      setContactError("Error adding contact. Try again.");
    } finally {
      setIsAddingContact(false);
    }
  };

  // Deterministic room ID shared between two usernames regardless of who started the chat
  const getRoomId = (userA, userB) => [userA, userB].sort().join("_");

  // 4. Listen in real time to messages in the active 1-on-1 room
  useEffect(() => {
    if (!currentUser || !activeContact) {
      setMessages([]);
      return;
    }

    const roomId = getRoomId(currentUser.username, activeContact.username);
    const messagesQuery = query(
      collection(db, "messages"),
      where("roomId", "==", roomId),
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        const msgs = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setMessages(msgs);
      },
      (error) => {
        console.error("Firestore real-time listener error (click link below if index needed):", error);
      }
    );

    return () => unsubscribe();
  }, [currentUser, activeContact]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // 5. Send a message to Firestore
  const handleSendMessage = async (e) => {
    e.preventDefault();
    const text = messageText.trim();
    if (!text || !activeContact) return;

    const roomId = getRoomId(currentUser.username, activeContact.username);
    setMessageText("");

    try {
      await addDoc(collection(db, "messages"), {
        roomId,
        sender: currentUser.username,
        senderName: currentUser.displayName,
        recipient: activeContact.username,
        text,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Send message error:", err);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("vibe_user");
    setCurrentUser(null);
    setContacts([]);
    setActiveContact(null);
    setMessages([]);
  };

  // --- ONBOARDING SCREEN ---
  if (!currentUser) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>Vibe Space</h1>
          <p className="auth-subtitle">
            Claim your @username to chat across any phone or network.
          </p>
          <form onSubmit={handleRegister} className="auth-form">
            <input
              type="text"
              placeholder="Your Display Name (e.g. Alex)"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Choose @username (e.g. alex256)"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              required
            />
            {authError && <p className="error-text">{authError}</p>}
            <button type="submit" disabled={isRegistering}>
              {isRegistering ? "Connecting..." : "Start Chatting"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- MAIN CHAT INTERFACE ---
  return (
    <div className="chat-layout">
      {/* Sidebar: Profile + Save Contact + Contact List */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div>
            <h2>{currentUser.displayName}</h2>
            <span className="handle-badge">@{currentUser.username}</span>
          </div>
          <button onClick={handleLogout} className="logout-btn" title="Switch account">
            Exit
          </button>
        </div>

        <form onSubmit={handleAddContact} className="add-contact-form">
          <input
            type="text"
            placeholder="Add friend's @username..."
            value={newContactHandle}
            onChange={(e) => setNewContactHandle(e.target.value)}
          />
          <button type="submit" disabled={isAddingContact}>
            {isAddingContact ? "..." : "+ Save"}
          </button>
        </form>
        {contactError && <p className="error-text sidebar-error">{contactError}</p>}

        <div className="contact-list">
          {contacts.length === 0 ? (
            <p className="empty-contacts">
              No saved contacts yet. Share your handle{" "}
              <strong>@{currentUser.username}</strong> with a friend on another phone,
              or enter their @username above!
            </p>
          ) : (
            contacts.map((c) => (
              <div
                key={c.username}
                className={`contact-item ${
                  activeContact?.username === c.username ? "active" : ""
                }`}
                onClick={() => setActiveContact(c)}
              >
                <div className="avatar">
                  {c.displayName?.charAt(0).toUpperCase() || "?"}
                </div>
                <div className="contact-info">
                  <div className="contact-name">{c.displayName}</div>
                  <div className="contact-handle">@{c.username}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Conversation Window */}
      <main className="chat-main">
        {activeContact ? (
          <>
            <header className="chat-header">
              <div className="avatar">
                {activeContact.displayName?.charAt(0).toUpperCase()}
              </div>
              <div>
                <h3>{activeContact.displayName}</h3>
                <span className="status-text">@{activeContact.username} • Live</span>
              </div>
            </header>

            <div className="messages-area">
              {messages.length === 0 ? (
                <p className="empty-messages">
                  Say hello to {activeContact.displayName}! Messages sync in real time.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender === currentUser.username;
                  return (
                    <div
                      key={msg.id}
                      className={`message-bubble ${isMine ? "mine" : "theirs"}`}
                    >
                      <p>{msg.text}</p>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="message-input-form">
              <input
                type="text"
                placeholder={`Message @${activeContact.username}...`}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
              />
              <button type="submit">Send</button>
            </form>
          </>
        ) : (
          <div className="no-chat-selected">
            <h3>Welcome to Vibe Space</h3>
            <p>Save a contact by @username on the left to start messaging across devices.</p>
          </div>
        )}
      </main>
    </div>
  );
}