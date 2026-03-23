import { io } from "socket.io-client";

const socket = io("https://quem-sou-production.up.railway.app");

export default socket;