import React from "react";
import VideoChat from "./components/videoChat";
import ChatSystem from "./components/chatSystem";
const APP_ID = "d6a16e970701493da3c76beed5633121";
const CHANNEL = "testChannel";
export default function App() {
  return (
    <div>
      <VideoChat />
       <ChatSystem APP_ID={APP_ID} CHANNEL={CHANNEL} />
      {/* You can import ChatSystem later here */}
    </div>


  );
}
