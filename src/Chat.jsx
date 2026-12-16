

import React, { useState, useEffect, useRef } from "react";
import "./Chat.css";

const getCurrentTime = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function Chat() {
  const [contacts, setContacts] = useState(() => {
    try {
      const saved = localStorage.getItem("vibe-space-contacts");
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [activeContactId, setActiveContactId] = useState(() => {
    return localStorage.getItem("vibe-space-active-contact") || null;
  });

  const [threads, setThreads] = useState(() => {
    try {
      const saved = localStorage.getItem("vibe-space-threads");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newHandle, setNewHandle] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef(null);

  const activeContact =
    contacts.find((c) => c.id === activeContactId) || contacts[0] || null;

  const activeMessages = activeContact
    ? threads[activeContact.id] || []
    : [];

  useEffect(() => {
    localStorage.setItem("vibe-space-contacts", JSON.stringify(contacts));
  }, [contacts]);

  useEffect(() => {
    if (activeContact) {
      localStorage.setItem("vibe-space-active-contact", activeContact.id);
    } else {
      localStorage.removeItem("vibe-space-active-contact");
    }
  }, [activeContact]);

  useEffect(() => {
    localStorage.setItem("vibe-space-threads", JSON.stringify(threads));
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threads, activeContactId]);

  const handleAddContact = (e) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const trimmedHandle = newHandle.trim();
    if (!trimmedName) return;

    const created = {
      id: `contact-${Date.now()}`,
      name: trimmedName,
      handle: trimmedHandle || "Direct Contact",
      createdAt: getCurrentTime()
    };

    setContacts((prev) => [created, ...prev]);
    setActiveContactId(created.id);
    setNewName("");
    setNewHandle("");
    setShowAddForm(false);
  };

  const handleDeleteContact = (idToDelete) => {
    setContacts((prev) => prev.filter((c) => c.id !== idToDelete));
    setThreads((prev) => {
      const updated = { ...prev };
      delete updated[idToDelete];
      return updated;
    });
    if (activeContact?.id === idToDelete) {
      setActiveContactId(null);
    }
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || !activeContact) return;

    const newMessage = {
      id: Date.now(),
      sender: "You",
      text: trimmed,
      time: getCurrentTime()
    };

    setThreads((prev) => ({
      ...prev,
      [activeContact.id]: [...(prev[activeContact.id] || []), newMessage]
    }));

    setInputText("");
  };

  const handleClearChat = () => {
    if (!activeContact) return;
    setThreads((prev) => ({
      ...prev,
      [activeContact.id]: []
    }));
  };

  const filteredContacts = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.handle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="app-shell">
      <aside className="contacts-sidebar">
        <div className="sidebar-header">
          <h3>Vibe Space</h3>
          <button
            type="button"
            className="add-contact-toggle"
            onClick={() => setShowAddForm((prev) => !prev)}
            title="Add a person"
          >
            {showAddForm ? "×" : "+ New"}
          </button>
        </div>

        {showAddForm && (
          <form className="add-contact-form" onSubmit={handleAddContact}>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Person's name (required)"
              autoFocus
            />
            <input
              type="text"
              value={newHandle}
              onChange={(e) => setNewHandle(e.target.value)}
              placeholder="Phone, email, or @username"
            />
            <button type="submit">Save Contact</button>
          </form>
        )}

        <div className="search-box">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your contacts..."
          />
        </div>

        <div className="contacts-list">
          {filteredContacts.length === 0 ? (
            <p className="empty-sidebar-text">
              {contacts.length === 0
                ? "No contacts yet. Click + New above to add someone."
                : "No matching contacts."}
            </p>
          ) : (
            filteredContacts.map((contact) => (
              <div
                key={contact.id}
                className={`contact-item ${
                  contact.id === activeContact?.id ? "active" : ""
                }`}
                onClick={() => setActiveContactId(contact.id)}
              >
                <div className="contact-avatar">
                  {contact.name.charAt(0).toUpperCase()}
                </div>
                <div className="contact-meta">
                  <span className="contact-name">{contact.name}</span>
                  <span className="contact-status">{contact.handle}</span>
                </div>
                <button
                  type="button"
                  className="delete-contact-btn"
                  title={`Remove ${contact.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteContact(contact.id);
                  }}
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      <main className="chat-container">
        {activeContact ? (
          <>
            <header className="chat-header">
              <div>
                <h2>{activeContact.name}</h2>
                <span className="header-subtitle">{activeContact.handle}</span>
              </div>
              <button
                type="button"
                className="clear-chat-btn"
                onClick={handleClearChat}
              >
                Clear Chat
              </button>
            </header>

            <div className="messages-list">
              {activeMessages.length === 0 ? (
                <div className="empty-chat-state">
                  <p>
                    Start your conversation with{" "}
                    <strong>{activeContact.name}</strong>.
                  </p>
                </div>
              ) : (
                activeMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`message-bubble ${
                      msg.sender === "You" ? "sent" : "received"
                    }`}
                  >
                    <div className="message-top">
                      <span className="sender-name">{msg.sender}</span>
                      {msg.time && (
                        <span className="message-time">{msg.time}</span>
                      )}
                    </div>
                    <p>{msg.text}</p>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="chat-input-form" onSubmit={handleSendMessage}>
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`Write a message to ${activeContact.name}...`}
              />
              <button type="submit">Send</button>
            </form>
          </>
        ) : (
          <div className="welcome-empty-screen">
            <h2>Welcome to Vibe Space</h2>
            <p>
              Click <strong>+ New</strong> on the left to add any friend,
              classmate, or colleague and start messaging.
            </p>
            <button
              type="button"
              className="primary-add-btn"
              onClick={() => setShowAddForm(true)}
            >
              + Add Your First Contact
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
