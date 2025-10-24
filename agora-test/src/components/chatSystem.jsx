import React, { useState, useEffect } from "react";
import AgoraRTM, { createInstance } from "agora-rtm-sdk"; // NG version

export default function ChatSystem({ APP_ID, CHANNEL }) {
  const [client, setClient] = useState(null);
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [uid, setUid] = useState(null);

  const BACKEND_RTM_TOKEN = "http://localhost:8080/rtm/token";

  useEffect(() => {
    const initRTM = async () => {
      const newUid = Math.floor(Math.random() * 100000);
      setUid(newUid);

      // Fetch RTM token
      const res = await fetch(BACKEND_RTM_TOKEN, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid: newUid }),
      });

      const data = await res.json();
      const token = data.rtmToken;

      // Create Agora RTM client
      const rtmClient = createInstance(APP_ID);
      await rtmClient.login({ uid: String(newUid), token });

      // Join channel
      const rtmChannel = await rtmClient.createChannel(CHANNEL);
      await rtmChannel.join();

      // Listen for messages
      rtmChannel.on("ChannelMessage", ({ text }, memberId) => {
        setMessages((prev) => [...prev, { uid: memberId, text }]);
      });

      setClient(rtmClient);
      setChannel(rtmChannel);
    };

    initRTM();

    return () => {
      if (channel) channel.leave();
      if (client) client.logout();
    };
  }, []);

  const sendMessage = async () => {
    if (!input.trim()) return;
    if (channel) {
      await channel.sendMessage({ text: input });
      setMessages((prev) => [...prev, { uid, text: input }]);
      setInput("");
    }
  };

  return (
    <div style={{ marginTop: "30px", width: "400px", margin: "30px auto", textAlign: "left" }}>
      <h3>Chat System</h3>
      <div
        style={{
          border: "1px solid #ccc",
          height: "300px",
          padding: "10px",
          overflowY: "scroll",
          marginBottom: "10px",
          background: "#f9f9f9",
        }}
      >
        {messages.map((msg, idx) => (
          <div key={idx} style={{ margin: "5px 0" }}>
            <b>{msg.uid === uid ? "Me" : msg.uid}:</b> {msg.text}
          </div>
        ))}
      </div>
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        style={{ width: "80%", padding: "5px" }}
        placeholder="Type a message..."
      />
      <button onClick={sendMessage} style={{ width: "18%", marginLeft: "2%", padding: "5px" }}>
        Send
      </button>
    </div>
  );
}
