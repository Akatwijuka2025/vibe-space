
import React, { useRef, useState } from "react";
import Chat from "./Chat.jsx";

export default function App() {
  const fileInputRef = useRef(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [displayName, setDisplayName] = useState("julius");
  const [draftName, setDraftName] = useState("julius");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [activeContact, setActiveContact] = useState("alex @alex256");
  const [callMode, setCallMode] = useState(null); // null | "voice" | "video"
  const [statusNote, setStatusNote] = useState("");

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUrl(URL.createObjectURL(file));
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (draftName.trim()) {
      setDisplayName(draftName.trim());
    }
    setIsSettingsOpen(false);
  };

  const handleMessageClick = () => {
    setCallMode(null);
    setStatusNote(`Messaging ${activeContact}`);
  };

  const handleVoiceCallClick = () => {
    setCallMode("voice");
    setStatusNote(`Voice call started with ${activeContact}`);
  };

  const handleVideoCallClick = () => {
    setCallMode("video");
    setStatusNote(`Video call started with ${activeContact}`);
  };

  const handleEndCall = () => {
    setCallMode(null);
    setStatusNote(`Call with ${activeContact} ended`);
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0b1120", color: "#f8fafc" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "10px 14px",
          background: "#0f172a",
          borderBottom: "1px solid #1e293b",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Change profile picture"
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "9999px",
              overflow: "hidden",
              cursor: "pointer",
              border: "1px solid #334155",
              background: "#2563eb",
              color: "#fff",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Profile"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <span>{(displayName || "J").charAt(0).toUpperCase()}</span>
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            hidden
          />

          <div>
            <div style={{ fontWeight: 600 }}>{displayName}</div>
            <div style={{ fontSize: "0.85rem", opacity: 0.75 }}>@julius2456</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setDraftName(displayName);
            setIsSettingsOpen((prev) => !prev);
          }}
          style={{
            padding: "6px 12px",
            borderRadius: "6px",
            cursor: "pointer",
            background: "#1e293b",
            color: "#f8fafc",
            border: "1px solid #334155",
          }}
        >
          Settings
        </button>
      </header>

      {isSettingsOpen && (
        <div
          style={{
            padding: "12px 14px",
            background: "#111827",
            borderBottom: "1px solid #1e293b",
          }}
        >
          <form
            onSubmit={handleSaveSettings}
            style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}
          >
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Display name"
              style={{ padding: "6px 8px", borderRadius: "4px", color: "#0f172a" }}
            />
            <button type="submit" style={{ padding: "6px 10px", cursor: "pointer" }}>
              Save
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl("")}
                style={{ padding: "6px 10px", cursor: "pointer" }}
              >
                Remove Photo
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              style={{ padding: "6px 10px", cursor: "pointer" }}
            >
              Close
            </button>
          </form>
        </div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          padding: "8px 14px",
          background: "#1e293b",
          borderBottom: "1px solid #334155",
          flexWrap: "wrap",
        }}
      >
        <div style={{ fontSize: "0.9rem" }}>
          <strong>Active Chat:</strong> {activeContact}
          {statusNote ? ` — ${statusNote}` : ""}
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={handleMessageClick}
            style={{ padding: "5px 10px", borderRadius: "5px", cursor: "pointer" }}
          >
            Message
          </button>
          <button
            type="button"
            onClick={handleVoiceCallClick}
            style={{ padding: "5px 10px", borderRadius: "5px", cursor: "pointer" }}
          >
            Voice call
          </button>
          <button
            type="button"
            onClick={handleVideoCallClick}
            style={{ padding: "5px 10px", borderRadius: "5px", cursor: "pointer" }}
          >
            Video call
          </button>
          {callMode && (
            <button
              type="button"
              onClick={handleEndCall}
              style={{ padding: "5px 10px", borderRadius: "5px", cursor: "pointer" }}
            >
              End Call
            </button>
          )}
        </div>
      </div>

      <Chat
        displayName={displayName}
        avatarUrl={avatarUrl}
        callMode={callMode}
        onSelectContact={setActiveContact}
      />
    </div>
  );
}
