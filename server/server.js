const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

let salas = {};

function gerarPersonagemAleatorio() {
  const personagens = ["Mario","Luigi","Peach","Link","Zelda","Pikachu"];
  return personagens[Math.floor(Math.random()*personagens.length)];
}

function escolherProximoCharada(sala) {
  const aindaNaoFoi = sala.players.filter(p => !p.foiCharada);
  if (aindaNaoFoi.length === 0) sala.players.forEach(p => p.foiCharada = false);
  const candidatos = sala.players.filter(p => !p.foiCharada);
  const indexAleatorio = Math.floor(Math.random() * candidatos.length);
  sala.charadaIndex = sala.players.findIndex(p => p.id === candidatos[indexAleatorio].id);
  sala.rodadaAtiva = false;
}

function novaPartida(sala) {
  sala.rodadaAtual = 1;
  sala.turnoAtual = 0;
  sala.perguntas = [];
  sala.chutePendente = null;
  sala.perguntaPendente = null;
  sala.rodadaAtiva = false;
  sala.vencedor = null;
  sala.respostaCorreta = gerarPersonagemAleatorio();

  sala.players.forEach(p => {
    p.jaPerguntou = false;
    p.perguntasFeitas = 0;
    p.chutesErrados = 0;
    p.foiCharada = false;
    // Pontuação inicial +20 se ainda não existir
    if (!p.pontos) p.pontos = 20;
    else p.pontos += 20;
  });

  escolherProximoCharada(sala);
}

function iniciarTurnos(sala) {
  sala.turnoAtual = (sala.charadaIndex + 1) % sala.players.length;
  sala.rodadaAtiva = true;
}

function proximoTurno(sala) {
  if (!sala.players.length) return;
  do {
    sala.turnoAtual = (sala.turnoAtual + 1) % sala.players.length;
  } while (sala.turnoAtual === sala.charadaIndex && sala.players.length > 1);
}

io.on("connection", (socket) => {
  console.log("Usuário conectado:", socket.id);

  socket.on("entrarSala", ({ salaId, nome }) => {
    socket.join(salaId);
    if (!salas[salaId]) {
      salas[salaId] = {
        players: [],
        charadaIndex: 0,
        turnoAtual: 0,
        rodadaAtual: 1,
        perguntas: [],
        chutePendente: null,
        perguntaPendente: null,
        rodadaAtiva: false,
        respostaCorreta: null,
        vencedor: null,
        ranking: {},
        criador: socket.id
      };
    }
    const sala = salas[salaId];
    sala.players = sala.players.filter(j => j.id !== socket.id);
    sala.players.push({ id: socket.id, nome, jaPerguntou:false, perguntasFeitas:0, chutesErrados:0, foiCharada:false, pontos:20 });
    if(!sala.ranking[nome]) sala.ranking[nome] = { pontos:20, vitorias:0, perguntas:0, chutesErrados:0 };
    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("iniciarPartida", ({ salaId }) => {
    const sala = salas[salaId];
    if(!sala || socket.id !== sala.criador) return;
    novaPartida(sala);
    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("decidirCharada", ({ salaId, aceitar }) => {
    const sala = salas[salaId];
    if(!sala) return;
    const charada = sala.players[sala.charadaIndex];
    if(charada.id !== socket.id) return;

    if(aceitar){
      charada.foiCharada = true;
      iniciarTurnos(sala);
    } else {
      escolherProximoCharada(sala);
    }

    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("fazerPergunta", ({ salaId, pergunta }) => {
    const sala = salas[salaId];
    if(!sala || !sala.rodadaAtiva || !pergunta.trim()) return;

    const jogador = sala.players[sala.turnoAtual];
    const charada = sala.players[sala.charadaIndex];
    if(!jogador || jogador.id === charada.id) return;
    if(jogador.jaPerguntou) return;
    if(sala.perguntaPendente || sala.chutePendente) return;

    sala.perguntaPendente = { jogadorId: jogador.id, texto: pergunta };
    jogador.perguntasFeitas++;
    sala.ranking[jogador.nome].perguntas++;
    sala.ranking[jogador.nome].pontos -= 2;

    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("responderPergunta", ({ salaId, resposta }) => {
    const sala = salas[salaId];
    if(!sala || !sala.perguntaPendente) return;
    const charada = sala.players[sala.charadaIndex];
    if(charada.id !== socket.id) return;

    const jogador = sala.players.find(j => j.id === sala.perguntaPendente.jogadorId);
    if(!jogador){ sala.perguntaPendente = null; return; }

    sala.perguntas.push({ jogador: jogador.nome, texto: sala.perguntaPendente.texto, resposta });
    jogador.jaPerguntou = true;
    sala.perguntaPendente = null;

    const todosPerguntaram = sala.players
      .filter(p => p.id !== charada.id)
      .every(p => p.jaPerguntou);

    if(todosPerguntaram){
      sala.rodadaAtual++;
      sala.players.forEach(p => { if(p.id !== charada.id) p.jaPerguntou = false; });
      sala.turnoAtual = (sala.charadaIndex + 1) % sala.players.length;
    } else {
      proximoTurno(sala);
    }

    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("chutar", ({ salaId, chute }) => {
    const sala = salas[salaId];
    if(!sala || !sala.rodadaAtiva) return;
    const jogador = sala.players[sala.turnoAtual];
    if(!jogador || jogador.id!==socket.id) return;
    sala.chutePendente = { jogadorId: jogador.id, texto: chute };
    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("validarChute", ({ salaId, certo }) => {
    const sala = salas[salaId];
    if(!sala || !sala.chutePendente) return;
    const charada = sala.players[sala.charadaIndex];
    if(charada.id !== socket.id) return;

    const jogador = sala.players.find(j=>j.id===sala.chutePendente.jogadorId);
    if(!jogador){ sala.chutePendente=null; return; }

    if(certo){
      sala.vencedor = jogador.nome;
      sala.rodadaAtiva = false;

      // Pontuação correta
      const bonusRodadas = 10 - sala.rodadaAtual;
      sala.ranking[jogador.nome].vitorias += 1;
      sala.ranking[jogador.nome].pontos += 100 + bonusRodadas*10;
      sala.ranking[charada.nome].pontos += 50 + bonusRodadas*10;

    } else {
      jogador.chutesErrados++;
      sala.ranking[jogador.nome].chutesErrados++;
      sala.ranking[jogador.nome].pontos -= sala.rodadaAtual <= 3 ? 30 : 15;

      proximoTurno(sala);
      const prox = sala.players[sala.turnoAtual];
      if(prox) prox.jaPerguntou = false;
    }

    sala.chutePendente=null;
    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("novaPartida", ({ salaId }) => {
    const sala = salas[salaId];
    if(!sala) return;
    novaPartida(sala);
    io.to(salaId).emit("estadoSala", sala);
  });

  socket.on("disconnect",()=> {
    for(let salaId in salas){
      const sala = salas[salaId];
      sala.players = sala.players.filter(j=>j.id!==socket.id);
      if(sala.turnoAtual>=sala.players.length) sala.turnoAtual=0;
      if(sala.charadaIndex>=sala.players.length) sala.charadaIndex=0;
      io.to(salaId).emit("estadoSala", sala);
    }
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("Servidor rodando na porta " + PORT);
});