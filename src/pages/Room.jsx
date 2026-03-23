import { useParams, useLocation } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import socket from "../socket";

export default function Room() {
  const { id } = useParams();
  const query = new URLSearchParams(useLocation().search);
  const nome = query.get("nome");

  const [sala, setSala] = useState({
    players: [], turnoAtual: 0, rodadaAtual: 1, perguntas: [],
    charadaIndex: 0, ranking: {}, chutePendente: null,
    perguntaPendente: null, rodadaAtiva: false, respostaCorreta: null, vencedor: null, criador: null
  });

  const [pergunta, setPergunta] = useState("");
  const [chute, setChute] = useState("");
  const [novaPartidaAviso, setNovaPartidaAviso] = useState(false);
  const entrou = useRef(false);

  useEffect(() => {
    if (!nome) return;
    if (!entrou.current) {
      socket.emit("entrarSala", { salaId: id, nome });
      entrou.current = true;
    }

    socket.off("estadoSala");
    socket.on("estadoSala", novaSala => {
      if (sala.rodadaAtual > 1 && novaSala.rodadaAtual === 1) {
        setNovaPartidaAviso(true);
        setTimeout(() => setNovaPartidaAviso(false), 3000);
      }
      setSala(novaSala);
    });

    return () => socket.off("estadoSala");
  }, [id, nome]);

  if (!nome) return <h2>Erro: entre pelo menu inicial</h2>;

  const jogadorAtual = sala.players[sala.turnoAtual];
  const charada = sala.players[sala.charadaIndex];
  const chutePendente = sala.chutePendente;
  const perguntaPendente = sala.perguntaPendente;
  const minhaVez = jogadorAtual?.id === socket.id;
  const souCharada = charada?.id === socket.id;

  const podeEscolherCharada = !sala.rodadaAtiva && charada?.id === socket.id;
  const podePerguntar = minhaVez && !souCharada && sala.rodadaAtiva && !perguntaPendente && !chutePendente;
  const podeChutar = minhaVez && !souCharada && sala.rodadaAtiva && !perguntaPendente && !chutePendente;

  const iniciarNovaPartida = () => socket.emit("novaPartida", { salaId: id });

  return (
    <div className="p-5 bg-gradient-to-br from-purple-200 via-pink-200 to-yellow-200 min-h-screen font-sans">
      <h2 className="text-2xl font-bold mb-2 text-center">Sala: {id}</h2>
      <div className="flex justify-center gap-8 mb-4 text-lg font-semibold">
        <span>Rodada: {sala.rodadaAtual}/10</span>
        <span>Turno: <span className="font-bold">{jogadorAtual?.nome || "Aguardando..."}</span></span>
        <span>Charada: {charada?.nome || "Aguardando..."}</span>
      </div>

      <div className="flex justify-center mb-4">
        {sala.players.map((j, idx) => (
          <div key={j.id} className={`border rounded-lg p-2 mx-1 ${idx === sala.charadaIndex ? "bg-yellow-300" : idx === sala.turnoAtual ? "bg-green-400 font-bold" : ""}`}>
            {j.nome} {idx === sala.charadaIndex && "🎭"} {idx === sala.turnoAtual && "👉"} | {sala.ranking[j.nome]?.pontos || 0} pts
          </div>
        ))}
      </div>

      {/* Aviso de nova partida */}
      {novaPartidaAviso && (
        <div className="text-center mb-4 p-3 bg-green-200 border rounded">
          ⚡ Nova partida iniciada! Rodada resetada e +20 pontos adicionados.
        </div>
      )}

      {/* Botão iniciar nova partida (apenas criador e partida não ativa) */}
      {socket.id === sala.criador && !sala.rodadaAtiva && !sala.vencedor && (
        <div className="text-center mb-4">
          <button
            className="bg-purple-500 text-white px-4 py-2 rounded"
            onClick={iniciarNovaPartida}
          >
            Iniciar Nova Partida
          </button>
        </div>
      )}

      {/* Escolher Charada */}
      {podeEscolherCharada && (
        <div className="text-center mb-4">
          <button className="bg-blue-500 text-white px-4 py-2 rounded mr-2"
            onClick={() => socket.emit("decidirCharada", { salaId: id, aceitar: true })}>
            Quero ser o Charada
          </button>
          <button className="bg-gray-500 text-white px-4 py-2 rounded"
            onClick={() => socket.emit("decidirCharada", { salaId: id, aceitar: false })}>
            Passar a vez
          </button>
        </div>
      )}

      {/* Pergunta */}
      {sala.rodadaAtiva && (
        <div className="text-center mb-4">
          <input
            type="text"
            placeholder={podePerguntar ? "Digite sua pergunta..." : "Aguardando sua vez..."}
            className="border p-2 rounded mr-2"
            value={pergunta}
            onChange={e => setPergunta(e.target.value)}
            disabled={!podePerguntar}
          />
          <button
            className="bg-blue-500 text-white px-2 py-1 rounded"
            onClick={() => { socket.emit("fazerPergunta", { salaId: id, pergunta }); setPergunta(""); }}
            disabled={!podePerguntar || !pergunta}
          >
            Enviar pergunta
          </button>
        </div>
      )}

      {/* Charada responde pergunta */}
      {souCharada && perguntaPendente && (
        <div className="text-center mb-4 p-3 border rounded bg-yellow-200">
          <h4>{sala.players.find(j => j.id === perguntaPendente.jogadorId)?.nome} perguntou: "{perguntaPendente.texto}"</h4>
          <button className="bg-green-500 text-white px-2 py-1 rounded mr-2"
            onClick={() => socket.emit("responderPergunta", { salaId: id, resposta: "Sim" })}>✅ Sim</button>
          <button className="bg-red-500 text-white px-2 py-1 rounded"
            onClick={() => socket.emit("responderPergunta", { salaId: id, resposta: "Não" })}>❌ Não</button>
        </div>
      )}

      {/* Chute */}
      {podeChutar && (
        <div className="text-center mb-4">
          <input
            type="text"
            placeholder="Eu acho que é..."
            className="border p-2 rounded mr-2"
            value={chute}
            onChange={e => setChute(e.target.value)}
          />
          <button
            className="bg-red-500 text-white px-2 py-1 rounded"
            onClick={() => { socket.emit("chutar", { salaId: id, chute }); setChute(""); }}
          >
            🎯 Chutar
          </button>
        </div>
      )}

      {/* Charada valida chute */}
      {souCharada && chutePendente && (
        <div className="text-center mb-4 p-3 border rounded bg-yellow-200">
          <h4>{sala.players.find(j => j.id === chutePendente.jogadorId)?.nome} chutou: "{chutePendente.texto}"</h4>
          <button className="bg-green-500 text-white px-2 py-1 rounded mr-2" onClick={() => socket.emit("validarChute", { salaId: id, certo: true })}>✅ Sim</button>
          <button className="bg-red-500 text-white px-2 py-1 rounded" onClick={() => socket.emit("validarChute", { salaId: id, certo: false })}>❌ Não</button>
        </div>
      )}

      {/* Histórico */}
      <h3 className="mt-4 mb-2 font-semibold">Perguntas:</h3>
      <ul className="list-disc list-inside">
        {sala.perguntas.map((p, i) => (<li key={i}><strong>{p.jogador}:</strong> {p.texto} - {p.resposta}</li>))}
      </ul>

      {/* Ranking */}
      <h3 className="mt-4 mb-2 font-semibold">Ranking:</h3>
      <ul className="list-disc list-inside">
        {Object.entries(sala.ranking).map(([n, r]) => (
          <li key={n}>
            {n}: {r.pontos} pts | Vitórias: {r.vitorias} | Perguntas: {r.perguntas} | Chutes Errados: {r.chutesErrados}
          </li>
        ))}
      </ul>
    </div>
  );
}   