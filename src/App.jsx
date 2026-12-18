

import React, { useEffect, useRef, useState } from "react";
import { db } from "./firebase";
import { startCallRoom } from "./webrtcCall";
import Chat from "./Chat";

export default function App() {
  const [currentUser] = useState("julius2456");
  const [activeChatUser, setActiveChatUser] = useState("alex256");

  const [callStatus, setCallStatus] = useState("");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [callRoomId, setCallRoomId] = useState("");

  const callCleanupRef = useRef(null);
  const callGenerationRef = useRef(0);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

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

  return (
    <div className="vibe-app">
      <header className="vibe-header">
        <div>
          <h2>Vibe Space</h2>
          <small>
            You: <strong>{currentUser}</strong> | Chatting with:{" "}
            <strong>{activeChatUser}</strong>
          </small>
        </div>

        <div>
          <label htmlFor="contact-select">Contact: </label>
          <select
            id="contact-select"
            value={activeChatUser}
            onChange={(e) => setActiveChatUser(e.target.value)}
          >
            <option value="alex256">alex256</option>
            <option value="sam789">sam789</option>
            <option value="mia101">mia101</option>
          </select>
        </div>

        <div className="call-controls">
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
      </header>

      {callStatus && <p className="call-status">{callStatus}</p>}

      {callRoomId && (
        <div className="video-grid">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            style={{ width: isVideoCall ? "240px" : "0px", height: isVideoCall ? "180px" : "0px" }}
          />
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            style={{ width: isVideoCall ? "240px" : "0px", height: isVideoCall ? "180px" : "0px" }}
          />
        </div>
      )}

      <Chat
        currentUser={currentUser}
        activeChatUser={activeChatUser}
        onStartCall={beginCall}
      />
    </div>
  );
}


