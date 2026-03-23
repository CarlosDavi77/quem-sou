// src/components/HistoryCenter.jsx
import React from "react";

export default function HistoryCenter({ sala }) {
  return (
    <div className="flex-1 bg-white rounded-lg shadow-lg p-4 flex flex-col overflow-y-auto max-h-[70vh]">
      <h3 className="text-xl font-bold mb-4 text-center text-purple-700">Histórico</h3>

      {sala.perguntas.length === 0 && (
        <p className="text-gray-400 text-center">Nenhuma pergunta ainda...</p>
      )}

      <div className="flex flex-col gap-2">
        {sala.perguntas.map((p,i)=>(
          <div
            key={i}
            className="p-2 rounded border bg-gray-50 hover:bg-gray-100 transition shadow-sm"
          >
            <span className="font-bold text-purple-600">{p.jogador}:</span> {p.texto} - <span className="italic text-green-600">{p.resposta}</span>
          </div>
        ))}

        {sala.chutePendente && (
          <div className="p-2 rounded border bg-red-100 font-semibold text-red-800 animate-pulse shadow-md">
            {sala.players.find(j=>j.id===sala.chutePendente.jogadorId)?.nome} chutou: "{sala.chutePendente.texto}"
          </div>
        )}
      </div>
    </div>
  );
}