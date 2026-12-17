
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

  if (localVideoRef?.current) {
    localVideoRef.current.srcObject = localStream;
  }

  const pc = new RTCPeerConnection(rtcConfig);
  const remoteStream = new MediaStream();

  localStream.getTracks().forEach((track) => {
    pc.addTrack(track, localStream);
  });

  pc.ontrack = (event) => {
    event.streams[0]?.getTracks().forEach((track) => {
      remoteStream.addTrack(track);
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

  let unsubRoom = null;
  let unsubRemoteCandidates = null;

  if (!roomSnap.exists()) {
    // Caller creates room + offer
    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        await addDoc(callerCandidatesCol, event.candidate.toJSON());
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    await setDoc(roomRef, {
      offer: { type: offer.type, sdp: offer.sdp },
      videoEnabled: Boolean(videoEnabled),
    });

    unsubRoom = onSnapshot(roomRef, async (snap) => {
      const data = snap.data();
      if (data?.answer && !pc.currentRemoteDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      }
    });

    unsubRemoteCandidates = onSnapshot(calleeCandidatesCol, (snap) => {
      snap.docChanges().forEach(async (change) => {
        if (change.type === "added") {
          await pc.addIceCandidate(new RTCIceCandidate(change.doc.data()));
        }
      });
    });
  } else {
    // Callee joins existing room + creates answer
    pc.onicecandidate = async (event) => {
      if (event.candidate) {
        await addDoc(calleeCandidatesCol, event.candidate.toJSON());
      }
    };

    const data = roomSnap.data();
    if (data?.offer) {
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateDoc(roomRef, {
        answer: { type: answer.type, sdp: answer.sdp },
      });
    }

    unsubRemoteCandidates = onSnapshot(callerCandidatesCol, (snap) => {
      snap.docChanges().forEach(async (change) => {
        if (change.type === "added") {
          await pc.addIceCandidate(new RTCIceCandidate(change.doc.data()));
        }
      });
    });
  }

  return () => {
    if (typeof unsubRoom === "function") unsubRoom();
    if (typeof unsubRemoteCandidates === "function") unsubRemoteCandidates();
    localStream.getTracks().forEach((track) => track.stop());
    pc.close();
  };
}

