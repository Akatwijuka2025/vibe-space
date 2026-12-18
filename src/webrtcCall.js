
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from "firebase/firestore";

const rtcConfig = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export async function startCallRoom(
  db,
  roomId,
  videoEnabled,
  localVideoRef,
  remoteVideoRef,
  onRemoteStream
) {
  const localStream = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: Boolean(videoEnabled),
  });

  let pc;
  let remoteStream;
  let unsubRoom = null;
  let unsubRemoteCandidates = null;
  let isCleanedUp = false;

  const cleanup = () => {
    if (isCleanedUp) return;
    isCleanedUp = true;
    if (typeof unsubRoom === "function") unsubRoom();
    if (typeof unsubRemoteCandidates === "function") unsubRemoteCandidates();
    localStream.getTracks().forEach((track) => track.stop());
    if (pc && pc.connectionState !== "closed") pc.close();
    if (localVideoRef?.current?.srcObject === localStream) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteStream && remoteVideoRef?.current?.srcObject === remoteStream) {
      remoteVideoRef.current.srcObject = null;
    }
  };

  try {
    if (localVideoRef?.current) {
      localVideoRef.current.srcObject = localStream;
    }

    pc = new RTCPeerConnection(rtcConfig);
    remoteStream = new MediaStream();
    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });

    pc.ontrack = (event) => {
      const tracks = event.streams[0]?.getTracks() ?? (event.track ? [event.track] : []);
      tracks.forEach((track) => {
        if (!remoteStream.getTracks().some((existingTrack) => existingTrack.id === track.id)) {
          remoteStream.addTrack(track);
        }
      });
      if (remoteVideoRef?.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
      if (typeof onRemoteStream === "function") {
        onRemoteStream(remoteStream);
      }
    };

    const roomRef = doc(db, "calls", roomId);
    const roomSnap = await getDoc(roomRef);
    const callerCandidatesCol = collection(roomRef, "callerCandidates");
    const calleeCandidatesCol = collection(roomRef, "calleeCandidates");
    const pendingCandidates = [];
    let remoteDescriptionTask = null;

    const applyRemoteDescription = (description) => {
      if (pc.remoteDescription) return Promise.resolve();
      if (!remoteDescriptionTask) {
        remoteDescriptionTask = (async () => {
          await pc.setRemoteDescription(new RTCSessionDescription(description));
          for (const candidate of pendingCandidates.splice(0)) {
            await pc.addIceCandidate(candidate);
          }
        })();
      }
      return remoteDescriptionTask;
    };

    const addRemoteCandidate = async (candidate) => {
      const rtcCandidate = new RTCIceCandidate(candidate);
      if (!pc.remoteDescription) {
        pendingCandidates.push(rtcCandidate);
        return;
      }
      await pc.addIceCandidate(rtcCandidate);
    };

    const listenForCandidates = (candidateCollection) =>
      onSnapshot(
        candidateCollection,
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "added") {
              void addRemoteCandidate(change.doc.data()).catch((error) => {
                console.error("Failed to add remote ICE candidate:", error);
              });
            }
          });
        },
        (error) => console.error("Remote ICE candidate listener error:", error)
      );

    if (!roomSnap.exists()) {
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void addDoc(callerCandidatesCol, event.candidate.toJSON()).catch((error) => {
            console.error("Failed to save caller ICE candidate:", error);
          });
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await setDoc(roomRef, {
        offer: { type: offer.type, sdp: offer.sdp },
        videoEnabled: Boolean(videoEnabled),
      });

      unsubRoom = onSnapshot(
        roomRef,
        (snapshot) => {
          const answer = snapshot.data()?.answer;
          if (answer) {
            void applyRemoteDescription(answer).catch((error) => {
              console.error("Failed to apply call answer:", error);
            });
          }
        },
        (error) => console.error("Call room listener error:", error)
      );
      unsubRemoteCandidates = listenForCandidates(calleeCandidatesCol);
    } else {
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void addDoc(calleeCandidatesCol, event.candidate.toJSON()).catch((error) => {
            console.error("Failed to save callee ICE candidate:", error);
          });
        }
      };

      const offer = roomSnap.data()?.offer;
      if (!offer) {
        throw new Error(`Call room "${roomId}" does not contain an offer.`);
      }

      await applyRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateDoc(roomRef, {
        answer: { type: answer.type, sdp: answer.sdp },
      });

      unsubRemoteCandidates = listenForCandidates(callerCandidatesCol);
    }

    return cleanup;
  } catch (error) {
    cleanup();
    throw error;
  }
}

