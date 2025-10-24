import React, { useRef, useState } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";

// Create Agora client
const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });

export default function VideoChat() {
  const localVideoRef = useRef(null);
  const localTracksRef = useRef([]);
  const [joined, setJoined] = useState(false);
  const [remoteUsers, setRemoteUsers] = useState([]);

  const APP_ID = "d6a16e970701493da3c76beed5633121"; // Your Agora App ID
  const CHANNEL = "testChannel";
  const BACKEND_URL = "http://localhost:8080/rtc/token"; // Backend endpoint

  // ---------------- JOIN CHANNEL ----------------
  const joinChannel = async () => {
    try {
      const uid = Math.floor(Math.random() * 10000);

      const response = await fetch(BACKEND_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelName: CHANNEL,
          uid,
          role: "publisher",
          expireSeconds: 3600,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(`HTTP ${response.status}: ${text}`);
      }

      const data = await response.json();
      const token = data.rtcToken;
      if (!token) throw new Error("No token received from backend");

      await client.join(APP_ID, CHANNEL, token, uid);

      const [microphoneTrack, cameraTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
      localTracksRef.current = [microphoneTrack, cameraTrack];
      cameraTrack.play(localVideoRef.current);
      await client.publish([microphoneTrack, cameraTrack]);

      setJoined(true);
      console.log("Joined channel with UID:", uid);

      // ---------------- REMOTE USERS ----------------
      client.on("user-published", async (user, mediaType) => {
        await client.subscribe(user, mediaType);

        setRemoteUsers((prev) => Array.from(new Set([...prev, user.uid])));

        if (mediaType === "video") {
          const container = document.createElement("div");
          container.id = `remote-${user.uid}`;
          container.style.width = "400px";
          container.style.height = "300px";
          container.style.background = "#000";
          document.getElementById("remote-videos").appendChild(container);
          user.videoTrack.play(container);
        }

        if (mediaType === "audio") user.audioTrack.play();
      });

      client.on("user-unpublished", (user) => {
        const elem = document.getElementById(`remote-${user.uid}`);
        if (elem) elem.remove();
        setRemoteUsers((prev) => prev.filter((id) => id !== user.uid));
      });
    } catch (err) {
      console.error("Join error:", err);
    }
  };

  // ---------------- LEAVE CHANNEL ----------------
  const leaveChannel = async () => {
    try {
      localTracksRef.current.forEach((track) => {
        track.stop();
        track.close();
      });
      await client.leave();

      localVideoRef.current.innerHTML = "";
      const remoteContainer = document.getElementById("remote-videos");
      if (remoteContainer) remoteContainer.innerHTML = "";

      setRemoteUsers([]);
      setJoined(false);
      console.log("Left channel");
    } catch (err) {
      console.error("Leave error:", err);
    }
  };

  return (
    <div style={{ textAlign: "center", padding: "20px" }}>
      <h2>Agora Video Call</h2>

      {!joined ? (
        <button
          onClick={joinChannel}
          style={{ padding: "10px 20px", margin: "10px", background: "#007bff", color: "#fff" }}
        >
          Join
        </button>
      ) : (
        <button
          onClick={leaveChannel}
          style={{ padding: "10px 20px", margin: "10px", background: "#dc3545", color: "#fff" }}
        >
          Leave
        </button>
      )}

      <div style={{ display: "flex", gap: "20px", marginTop: "20px", justifyContent: "center" }}>
        <div>
          <h3>My Video</h3>
          <div ref={localVideoRef} style={{ width: "400px", height: "300px", background: "#000" }} />
        </div>
        <div>
          <h3>Remote Videos</h3>
          <div id="remote-videos" />
        </div>
      </div>
    </div>
  );
}
