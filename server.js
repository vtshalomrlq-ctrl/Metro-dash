const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*', methods: ['GET','POST'] } });
const rooms = new Map();
app.get('/', (_req,res) => res.send('Metro Dash multiplayer server online'));
app.get('/health', (_req,res) => res.json({ok:true, service:'Metro Dash multiplayer'}));
function publicPlayers(room) { return [...room.players.entries()].map(([peer,p]) => ({peer,isMe:false,presence:p})); }
function publish(roomName) { const room=rooms.get(roomName); if(room) io.to(roomName).emit('roomState',publicPlayers(room)); }
io.on('connection', socket => {
 socket.on('joinRoom', ({room,name,character}) => {
  if(typeof room!=='string'||room.length>100||typeof name!=='string') return socket.emit('roomError','Dados da sala inválidos.');
  let data=rooms.get(room); if(!data){data={players:new Map(),go:0};rooms.set(room,data)}
  if(data.players.size>=8&&!data.players.has(socket.id)) return socket.emit('roomError','Essa sala já está cheia (máximo 8 jogadores).');
  socket.data.room=room; socket.join(room);
  data.players.set(socket.id,{n:name.slice(0,12),c:Number(character)||0,a:0,s:0,d:0,x:0,y:0,t:0,cx:0});
  socket.emit('joined',{players:publicPlayers(data)}); publish(room);
 });
 socket.on('presence', state => {
  const roomName=socket.data.room,room=rooms.get(roomName); if(!room||!room.players.has(socket.id)||!state||typeof state!=='object')return;
  const p=room.players.get(socket.id);
  for(const k of ['a','s','d','x','y','t','cx']) if(Number.isFinite(Number(state[k]))) p[k]=Number(state[k]);
  io.to(roomName).emit('playerUpdate',{peer:socket.id,isMe:false,presence:p});
 });
 socket.on('startGame',()=>{
  const roomName=socket.data.room,room=rooms.get(roomName); if(!room||!room.players.has(socket.id))return;
  room.go+=1; io.to(roomName).emit('gameStart',{go:room.go});
 });
 socket.on('disconnect',()=>{
  const roomName=socket.data.room,room=rooms.get(roomName); if(!room)return;
  room.players.delete(socket.id); socket.to(roomName).emit('roomState',publicPlayers(room));
  if(room.players.size===0)rooms.delete(roomName);
 });
});
const port=process.env.PORT||3000;
server.listen(port,'0.0.0.0',()=>console.log('Metro Dash server listening on '+port));
