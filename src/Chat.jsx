

import React, { useEffect, useRef, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

export default function Chat({ currentUser, activeChatUser, onStartCall }) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const bottomRef = useRef(null);

  const chatId =
    currentUser && activeChatUser
      ? [currentUser, activeChatUser].sort().join("_")
      : "";

  useEffect(() => {
    setMessages([]);
    setLoadError("");
    setSendError("");
    setIsLoading(Boolean(chatId));
    if (!chatId) return;

    const messagesRef = collection(db, "chats", chatId, "messages");
    const q = query(messagesRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setMessages(list);
        setLoadError("");
        setIsLoading(false);
      },
      (err) => {
        console.error("Chat listener error:", err);
        setLoadError("Messages could not be loaded. Please try again.");
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [chatId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !chatId || !currentUser || isSending) return;

    setIsSending(true);
    setSendError("");
    try {
      await addDoc(collection(db, "chats", chatId, "messages"), {
        text: trimmed,
        sender: currentUser,
        recipient: activeChatUser,
        createdAt: serverTimestamp(),
      });
      setText("");
    } catch (err) {
      console.error("Failed to send message:", err);
      setSendError("Message could not be sent. Your draft is still here.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <section className="chat-panel">
      <div className="chat-header">
        <span>Chat with {activeChatUser}</span>
        {onStartCall && (
          <div>
            <button type="button" onClick={() => onStartCall(false)}>
              Voice
            </button>
            <button type="button" onClick={() => onStartCall(true)}>
              Video
            </button>
          </div>
        )}
      </div>

      <div className="chat-messages">
        {loadError ? (
          <p className="chat-error" role="alert">{loadError}</p>
        ) : isLoading ? (
          <p className="chat-empty">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="chat-empty">No messages yet. Say hi!</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={
                msg.sender === currentUser
                  ? "chat-bubble mine"
                  : "chat-bubble theirs"
              }
            >
              <strong>{msg.sender}: </strong>
              <span>{msg.text}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-form" onSubmit={handleSend}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Message ${activeChatUser}...`}
          disabled={isSending}
        />
        <button type="submit" disabled={isSending || !text.trim()}>
          {isSending ? "Sending..." : "Send"}
        </button>
      </form>
      {sendError && <p className="chat-error" role="alert">{sendError}</p>}
    </section>
  );
}

