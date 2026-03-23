import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function Home() {
  const [nome, setNome] = useState("");
  const navigate = useNavigate();

  function criarSala() {
  if (!nome) return alert("Digite seu nome");

  const salaId = Math.random().toString(36).substring(2, 8);
  navigate(`/room/${salaId}?nome=${nome}`);
}

function entrarSala() {
  if (!nome) return alert("Digite seu nome");

  const salaId = prompt("Digite o código da sala:");
  if (salaId) {
    navigate(`/room/${salaId}?nome=${nome}`);
  }
}

  return (
    <div style={{ textAlign: "center", marginTop: 100 }}>
      <h1>Quem sou eu? 🎮</h1>

      <input
        placeholder="Digite seu nome"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
      />

      <br /><br />

      <button onClick={criarSala}>Criar sala</button>
      <button onClick={entrarSala}>Entrar em sala</button>
    </div>
  );
}