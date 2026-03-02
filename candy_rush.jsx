import { useState, useEffect, useCallback } from "react";

const COLS = 8;
const ROWS = 8;
const CANDY_TYPES = 6;

const CANDY_COLORS = [
  { bg: "#FF3366", shadow: "#CC0044", emoji: "🍒" },
  { bg: "#FF9900", shadow: "#CC7700", emoji: "🍊" },
  { bg: "#FFDD00", shadow: "#CCAA00", emoji: "🍋" },
  { bg: "#44DD44", shadow: "#22AA22", emoji: "🍏" },
  { bg: "#4499FF", shadow: "#1166CC", emoji: "🫐" },
  { bg: "#CC44FF", shadow: "#8800CC", emoji: "🍇" },
];

function makeGrid() {
  let grid;
  do {
    grid = Array.from({ length: ROWS }, () =>
      Array.from({ length: COLS }, () => Math.floor(Math.random() * CANDY_TYPES))
    );
  } while (!hasMatches(grid) === false);
  return grid;
}

function hasMatches(grid) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS - 2; c++) {
      if (grid[r][c] !== null && grid[r][c] === grid[r][c+1] && grid[r][c] === grid[r][c+2]) return true;
    }
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS - 2; r++) {
      if (grid[r][c] !== null && grid[r][c] === grid[r+1][c] && grid[r][c] === grid[r+2][c]) return true;
    }
  }
  return false;
}

function findMatches(grid) {
  const matched = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS - 2; c++) {
      if (grid[r][c] !== null && grid[r][c] === grid[r][c+1] && grid[r][c] === grid[r][c+2]) {
        let k = c;
        while (k < COLS && grid[r][k] === grid[r][c]) { matched[r][k] = true; k++; }
      }
    }
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS - 2; r++) {
      if (grid[r][c] !== null && grid[r][c] === grid[r+1][c] && grid[r][c] === grid[r+2][c]) {
        let k = r;
        while (k < ROWS && grid[k][c] === grid[r][c]) { matched[k][c] = true; k++; }
      }
    }
  }
  return matched;
}

function removeMatches(grid, matched) {
  const newGrid = grid.map(row => [...row]);
  let count = 0;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if (matched[r][c]) { newGrid[r][c] = null; count++; }
  return { newGrid, count };
}

function applyGravity(grid) {
  const newGrid = grid.map(row => [...row]);
  for (let c = 0; c < COLS; c++) {
    let empty = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (newGrid[r][c] !== null) {
        newGrid[empty][c] = newGrid[r][c];
        if (empty !== r) newGrid[r][c] = null;
        empty--;
      }
    }
    for (let r = empty; r >= 0; r--) {
      newGrid[r][c] = Math.floor(Math.random() * CANDY_TYPES);
    }
  }
  return newGrid;
}

function canSwap(grid, r1, c1, r2, c2) {
  const testGrid = grid.map(row => [...row]);
  [testGrid[r1][c1], testGrid[r2][c2]] = [testGrid[r2][c2], testGrid[r1][c1]];
  const matched = findMatches(testGrid);
  return matched.some(row => row.some(v => v));
}

export default function CandyRush() {
  const [grid, setGrid] = useState(() => makeGrid());
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [matched, setMatched] = useState(null);
  const [phase, setPhase] = useState("idle"); // idle, flash, fall
  const [invalid, setInvalid] = useState(null);
  const [swapping, setSwapping] = useState(null);
  const [moves, setMoves] = useState(30);
  const [gameOver, setGameOver] = useState(false);
  const [highScore, setHighScore] = useState(0);

  const processMatches = useCallback((g, comboCount) => {
    const m = findMatches(g);
    const hasAny = m.some(row => row.some(v => v));
    if (!hasAny) {
      setAnimating(false);
      setMatched(null);
      setCombo(0);
      return;
    }
    setMatched(m);
    setPhase("flash");
    setTimeout(() => {
      const { newGrid, count } = removeMatches(g, m);
      const pts = count * 10 * (comboCount + 1);
      setScore(prev => {
        const ns = prev + pts;
        if (ns > highScore) setHighScore(ns);
        return ns;
      });
      setCombo(comboCount + 1);
      const fallen = applyGravity(newGrid);
      setGrid(fallen);
      setPhase("fall");
      setTimeout(() => {
        setMatched(null);
        setPhase("idle");
        processMatches(fallen, comboCount + 1);
      }, 400);
    }, 400);
  }, [highScore]);

  const handleCell = (r, c) => {
    if (animating || gameOver) return;
    if (!selected) {
      setSelected([r, c]);
      return;
    }
    const [sr, sc] = selected;
    if (sr === r && sc === c) { setSelected(null); return; }
    const dr = Math.abs(r - sr), dc = Math.abs(c - sc);
    if (dr + dc !== 1) { setSelected([r, c]); return; }

    if (!canSwap(grid, sr, sc, r, c)) {
      setInvalid([r, c]);
      setTimeout(() => setInvalid(null), 400);
      setSelected(null);
      return;
    }

    setSwapping([[sr, sc], [r, c]]);
    setSelected(null);
    setAnimating(true);
    const newGrid = grid.map(row => [...row]);
    [newGrid[sr][sc], newGrid[r][c]] = [newGrid[r][c], newGrid[sr][sc]];
    setTimeout(() => {
      setSwapping(null);
      setGrid(newGrid);
      setMoves(m => {
        const nm = m - 1;
        if (nm <= 0) setGameOver(true);
        return nm;
      });
      processMatches(newGrid, 0);
    }, 300);
  };

  const restart = () => {
    setGrid(makeGrid());
    setScore(0);
    setCombo(0);
    setSelected(null);
    setMatched(null);
    setAnimating(false);
    setPhase("idle");
    setMoves(30);
    setGameOver(false);
  };

  const cellSize = 56;

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #1a0030 0%, #3d005e 50%, #1a0030 100%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'Segoe UI', sans-serif",
      padding: 16,
    }}>
      {/* Title */}
      <div style={{ textAlign: "center", marginBottom: 16 }}>
        <div style={{
          fontSize: 42, fontWeight: 900, letterSpacing: 2,
          background: "linear-gradient(90deg, #ff6ec7, #ffdd00, #44eeff)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          textShadow: "none", lineHeight: 1,
        }}>🍬 CANDY RUSH</div>
        <div style={{ color: "#cc88ff", fontSize: 13, letterSpacing: 4, marginTop: 4 }}>MATCH 3 OR MORE</div>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 24, marginBottom: 16 }}>
        {[
          { label: "SCORE", value: score },
          { label: "MOVES", value: moves },
          { label: "BEST", value: highScore },
          { label: "COMBO", value: combo > 1 ? `x${combo}` : "-" },
        ].map(({ label, value }) => (
          <div key={label} style={{
            background: "rgba(255,255,255,0.07)", borderRadius: 12, padding: "8px 16px",
            textAlign: "center", border: "1px solid rgba(255,255,255,0.12)",
          }}>
            <div style={{ color: "#aa77cc", fontSize: 10, letterSpacing: 3 }}>{label}</div>
            <div style={{
              color: label === "COMBO" && combo > 2 ? "#ffdd00" : "#fff",
              fontSize: label === "SCORE" ? 22 : 20, fontWeight: 800,
            }}>{value}</div>
          </div>
        ))}
      </div>

      {/* Board */}
      <div style={{
        background: "rgba(255,255,255,0.05)",
        borderRadius: 20, padding: 10,
        border: "2px solid rgba(255,255,255,0.1)",
        boxShadow: "0 0 60px rgba(180,0,255,0.3)",
        position: "relative",
      }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: `repeat(${COLS}, ${cellSize}px)`,
          gap: 4,
        }}>
          {grid.map((row, r) =>
            row.map((type, c) => {
              const isSel = selected && selected[0] === r && selected[1] === c;
              const isFlash = matched && matched[r][c] && phase === "flash";
              const isInvalid = invalid && invalid[0] === r && invalid[1] === c;
              const candy = CANDY_COLORS[type] || CANDY_COLORS[0];

              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => handleCell(r, c)}
                  style={{
                    width: cellSize, height: cellSize,
                    background: isFlash
                      ? "radial-gradient(circle, #ffffff, #ffdd00)"
                      : isSel
                      ? `radial-gradient(circle at 35% 35%, #fff8, ${candy.bg})`
                      : `radial-gradient(circle at 35% 35%, #fffc, ${candy.bg})`,
                    borderRadius: 12,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 26,
                    cursor: gameOver ? "default" : "pointer",
                    boxShadow: isFlash
                      ? "0 0 20px #ffdd00, 0 0 40px #fff"
                      : isSel
                      ? `0 0 0 3px #fff, 0 4px 0 ${candy.shadow}, 0 0 20px #fff8`
                      : `0 4px 0 ${candy.shadow}, 0 2px 8px rgba(0,0,0,0.4)`,
                    transform: isFlash
                      ? "scale(1.15)"
                      : isSel
                      ? "scale(1.1) translateY(-3px)"
                      : isInvalid
                      ? "translateX(-4px)"
                      : "scale(1)",
                    transition: isFlash
                      ? "transform 0.2s, box-shadow 0.2s, background 0.2s"
                      : "transform 0.15s, box-shadow 0.15s",
                    border: isSel ? "2px solid #fff" : "2px solid rgba(255,255,255,0.2)",
                    userSelect: "none",
                    filter: gameOver ? "grayscale(0.5)" : "none",
                  }}
                >
                  {candy.emoji}
                </div>
              );
            })
          )}
        </div>

        {/* Game Over overlay */}
        {gameOver && (
          <div style={{
            position: "absolute", inset: 0, borderRadius: 20,
            background: "rgba(0,0,0,0.85)",
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            gap: 12,
          }}>
            <div style={{ fontSize: 48 }}>🍬</div>
            <div style={{ color: "#fff", fontSize: 28, fontWeight: 900 }}>GAME OVER!</div>
            <div style={{ color: "#ffdd00", fontSize: 20 }}>Score: {score}</div>
            {score >= highScore && score > 0 && (
              <div style={{ color: "#ff6ec7", fontSize: 14, letterSpacing: 2 }}>⭐ NEW HIGH SCORE!</div>
            )}
            <button onClick={restart} style={{
              marginTop: 8, padding: "12px 32px",
              background: "linear-gradient(135deg, #ff3366, #ff9900)",
              border: "none", borderRadius: 50, color: "#fff",
              fontSize: 16, fontWeight: 800, cursor: "pointer",
              boxShadow: "0 4px 20px rgba(255,100,0,0.5)",
              letterSpacing: 2,
            }}>PLAY AGAIN</button>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div style={{ marginTop: 14, color: "rgba(255,255,255,0.35)", fontSize: 12, textAlign: "center" }}>
        Click two adjacent candies to swap • Match 3+ to score • {moves} moves left
      </div>

      {combo > 1 && !gameOver && (
        <div style={{
          position: "fixed", top: "20%", left: "50%", transform: "translateX(-50%)",
          background: "linear-gradient(135deg, #ff3366, #ffdd00)",
          padding: "8px 24px", borderRadius: 50,
          color: "#fff", fontWeight: 900, fontSize: 22,
          animation: "fadeUp 0.5s ease-out",
          pointerEvents: "none",
          boxShadow: "0 4px 30px rgba(255,100,0,0.6)",
        }}>
          🔥 COMBO x{combo}!
        </div>
      )}

      <style>{`
        @keyframes fadeUp {
          from { opacity: 1; transform: translateX(-50%) translateY(0); }
          to { opacity: 0; transform: translateX(-50%) translateY(-40px); }
        }
      `}</style>
    </div>
  );
}
