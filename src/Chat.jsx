
import React, { useState, useEffect, useRef } from "react";
import "./Chat.css";

const SIMULATED_REPLIES = [
  "Hey! That sounds great.",
  "Tell me more about that!",
  "Haha, I totally agree.",
  "Nice! What are you working on next?",
  "Got it, makes sense to me!"
];

const INITIAL_MESSAGES = [
  { id: 1, sender: "Friend", text: "Welcome to Vibe Space! How's it going?" }
];

export default function Chat() {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("vibe-space-messages");
      const parsed = saved ? JSON.parse(saved) : INITIAL_MESSAGES;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_MESSAGES;
    } catch {
      return INITIAL_MESSAGES;
    }
  });
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("vibe-space-messages", JSON.stringify(messages));
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;

    const newMessage = {
      id: Date.now(),
      sender: "You",
      text: trimmed
    };

    setMessages((prev) => [...prev, newMessage]);
    setInputText("");
    setIsTyping(true);

    setTimeout(() => {
      const randomReply =
        SIMULATED_REPLIES[Math.floor(Math.random() * SIMULATED_REPLIES.length)];

      const friendMessage = {
        id: Date.now() + 1,
        sender: "Friend",
        text: randomReply
      };

      setMessages((prev) => [...prev, friendMessage]);
      setIsTyping(false);
    }, 1000);
  };

  return (
    <div className="chat-container">
      <header className="chat-header">
        <h2>Vibe Space Chat</h2>
      </header>

      <div className="messages-list">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`message-bubble ${msg.sender === "You" ? "sent" : "received"}`}
          >
            <span className="sender-name">{msg.sender}</span>
            <p>{msg.text}</p>
          </div>
        ))}

        {isTyping && (
          <div className="message-bubble received typing-indicator">
            <p>Friend is typing...</p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="chat-input-form" onSubmit={handleSendMessage}>
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type a message..."
        />
        <button type="submit">Send</button>
      </form>
    </div>
  );
}
