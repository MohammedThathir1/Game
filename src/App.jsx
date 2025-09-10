import React, { useState, useCallback, useEffect } from "react";

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUIT_COLORS = { "♠": "black", "♥": "red", "♦": "red", "♣": "black" };

function createDeck() {
  return SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({ suit, rank, id: `${rank}-${suit}` }))
  );
}

// Shuffles array in-place (Fisher-Yates)
function shuffleDeck(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getRankValue(rank) {
  return (
    { A: 1, J: 11, Q: 12, K: 13 }[rank] ?? parseInt(rank)
  );
}

function createGuaranteedHand() {
  // Returns hand containing at least one valid sequence & set
  let deck = createDeck();
  let hand = [];

  // Sequence: 3♠, 4♠, 5♠
  hand.push(...["3", "4", "5"].map((r) => ({ suit: "♠", rank: r, id: `${r}-♠` })));

  // Set: 8♠, 8♥, 8♦
  hand.push(...["♠", "♥", "♦"].map((s) => ({ suit: s, rank: "8", id: `8-${s}` })));

  // Remove used cards from deck
  const used = new Set(hand.map((c) => c.id));
  deck = deck.filter((c) => !used.has(c.id));

  // Fill remaining up to 13
  hand.push(...shuffleDeck(deck).slice(0, 7));
  return shuffleDeck(hand);
}

// Validation Functions (Modular - returns details for UI highlighting)
function findValidSequences(cards) {
  // Returns arrays of 3+ consecutive cards of the same suit, sorted ascending
  let result = [];
  let suitGroups = SUITS.map((suit) =>
    cards.filter((c) => c.suit === suit).sort((a, b) => getRankValue(a.rank) - getRankValue(b.rank))
  );
  suitGroups.forEach((group) => {
    for (let i = 0; i <= group.length - 3; i++) {
      let slice = group.slice(i, i + 3);
      let valid = slice.every(
        (c, idx) =>
          idx === 0 || getRankValue(c.rank) === getRankValue(slice[idx - 1].rank) + 1
      );
      if (valid) result.push(slice.map((c) => c.id));
    }
  });
  return result;
}

function findValidSets(cards) {
  // Returns arrays of 3+ same-rank cards, all suits different
  let result = [];
  RANKS.forEach((rank) => {
    let group = cards.filter((c) => c.rank === rank);
    if (group.length >= 3) {
      let suits = new Set(group.map((c) => c.suit));
      if (suits.size === group.length) result.push(group.map((c) => c.id));
    }
  });
  return result;
}

function Card({ card, selected, onClick, onDragStart, onDragEnd, dragging, dragOver }) {
  return (
    <button
      type="button"
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={() => onClick(card.id)}
      className={`w-16 h-24 sm:w-18 sm:h-28 rounded-xl shadow-md border border-gray-300
        flex flex-col items-center justify-between p-2 text-lg font-bold
        bg-gradient-to-br from-white to-gray-100 transition-all
        ${SUIT_COLORS[card.suit] === "red" ? "text-red-500" : "text-black"}
        ${selected ? "ring-4 ring-amber-400 border-amber-500" : "ring-0"}
        ${dragOver ? "scale-110 bg-yellow-50" : ""}
        ${dragging ? "opacity-50 scale-95 z-10" : ""}
      `}
      style={{
        userSelect: "none",
        touchAction: "manipulation",
      }}
      aria-label={`${card.rank}${card.suit}`}
    >
      <span className="self-start">{card.rank}</span>
      <span className="text-2xl">{card.suit}</span>
      <span className="self-end text-xs text-gray-500">{card.rank}</span>
    </button>
  );
}

export default function App() {
  // GAME STATE
  const [hand, setHand] = useState([]);
  const [selected, setSelected] = useState([]);
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [score, setScore] = useState(0);
  const [found, setFound] = useState([]);
  const [msg, setMsg] = useState("");
  const [showMsg, setShowMsg] = useState(false);

  // INIT HAND
  const newGame = useCallback(() => {
    setHand(createGuaranteedHand());
    setSelected([]);
    setScore(0);
    setFound([]);
    setMsg("");
    setShowMsg(false);
  }, []);

  useEffect(() => {
    newGame();
  }, [newGame]);

  // CARD DRAG & DROP
  function handleDragStart(e, idx) {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
  }
  function handleDragEnd() {
    setDragIdx(null);
    setDragOverIdx(null);
  }
  function handleDragOver(e, idx) {
    e.preventDefault();
    setDragOverIdx(idx);
  }
  function handleDrop(e, idx) {
    e.preventDefault();
    if (dragIdx !== null && dragIdx !== idx) {
      let arr = [...hand];
      const [card] = arr.splice(dragIdx, 1);
      arr.splice(idx, 0, card);
      setHand(arr);
    }
    setDragIdx(null);
    setDragOverIdx(null);
  }

  // CARD SELECTION
  function toggleSelect(id) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }
  function clearSelect() {
    setSelected([]);
    setMsg("");
    setShowMsg(false);
  }

  // SCAN HAND for valid combos (for highlighting)
  const sequences = findValidSequences(hand);
  const sets = findValidSets(hand);

  // CHECK SELECTED
  function checkSelectedCombo() {
    if (selected.length < 3) {
      setMsg("Select at least 3 cards.");
      setShowMsg(true);
      setTimeout(() => setShowMsg(false), 3000);
      return;
    }
    // Is it a valid sequence?
    let arr = selected.map((id) => hand.find((c) => c.id === id));
    arr.sort(
      (a, b) => getRankValue(a.rank) - getRankValue(b.rank) || SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit)
    );
    let validSeq =
      arr.every((c, i) =>
        i === 0 ||
        (c.suit === arr[i - 1].suit &&
          getRankValue(c.rank) === getRankValue(arr[i - 1].rank) + 1)
      ) && arr.length >= 3;

    // Is it a set?
    let validSet =
      arr.length >= 3 &&
      arr.every((c) => c.rank === arr[0].rank) &&
      [...new Set(arr.map((c) => c.suit))].length === arr.length;

    if (validSeq) {
      let pts = arr.length * 10;
      setScore((s) => s + pts);
      setFound((f) => [...f, { type: "sequence", cards: [...arr], points: pts }]);
      setMsg(`✅ Sequence! +${pts} pts.`);
    } else if (validSet) {
      let pts = arr.length * 15;
      setScore((s) => s + pts);
      setFound((f) => [...f, { type: "set", cards: [...arr], points: pts }]);
      setMsg(`✅ Set! +${pts} pts.`);
    } else {
      setMsg(
        "❌ Not valid.\n▶ Sequence: 3+ consecutive cards, same suit\n▶ Set: 3+ cards, same rank, all suits"
      );
    }
    setShowMsg(true);
    setTimeout(() => setShowMsg(false), 3500);
    setSelected([]);
  }

  // SORT HAND
  function sortHand() {
    setHand([
      ...hand
        .slice()
        .sort(
          (a, b) =>
            SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) ||
            getRankValue(a.rank) - getRankValue(b.rank)
        ),
    ]);
  }

  // UI Helpers for highlighting
  function highlightIds() {
    // IDs in found sequences/sets (for background highlight)
    let ids = new Set();
    sequences.concat(sets).forEach((group) => group.forEach((id) => ids.add(id)));
    return ids;
  }

  const idsToHighlight = highlightIds();

  // --- MOBILE-FIRST GAME UI ---
  return (
    <main className="min-h-screen w-full bg-gradient-to-br from-green-900 via-green-800 to-green-900 flex flex-col px-2 pt-3 pb-6">
      <div className="max-w-lg mx-auto w-full">
        {/* HEADER */}
        <div className="text-center py-2 mb-2">
          <div className="text-3xl sm:text-4xl font-bold text-white drop-shadow mb-1">
            🃏 Rummy
          </div>
          <div className="text-green-200 text-base sm:text-lg">
            Find sets & sequences. Tap cards, drag to rearrange.
          </div>
        </div>
        {/* SCORE BADGE */}
        <div className="fixed top-2 right-4 bg-blue-700 text-white rounded-full px-4 py-2 font-bold shadow-md text-lg z-50 sm:static sm:mb-3 sm:rounded-lg">
          Score: {score}
        </div>
        {/* GAME BUTTONS */}
        <div className="flex gap-2 justify-center my-2 flex-wrap">
          <button
            onClick={newGame}
            className="bg-blue-700 active:bg-blue-800 text-white px-3 py-2 rounded-lg shadow hover:scale-105 transition text-sm sm:text-base"
          >
            New Game
          </button>
          <button
            onClick={checkSelectedCombo}
            className="bg-amber-500 active:bg-amber-600 text-white px-3 py-2 rounded-lg shadow hover:scale-105 transition text-sm sm:text-base"
          >
            Check
          </button>
          <button
            onClick={clearSelect}
            className="bg-red-500 active:bg-red-600 text-white px-3 py-2 rounded-lg shadow hover:scale-105 transition text-sm sm:text-base"
          >
            Clear
          </button>
          <button
            onClick={sortHand}
            className="bg-indigo-600 active:bg-indigo-700 text-white px-3 py-2 rounded-lg shadow hover:scale-105 transition text-sm sm:text-base"
          >
            Sort
          </button>
        </div>
        {/* INSTRUCTIONS */}
        <div className="bg-white/10 backdrop-blur rounded-lg p-3 mb-2 text-white text-center text-xs sm:text-base">
          <p>
            <b>Sequence:</b> 3+ cards, same suit, consecutive (e.g. 3♠ 4♠ 5♠)<br />
            <b>Set:</b> 3+ cards, same rank, all different suits (e.g. 8♠ 8♥ 8♦)
          </p>
        </div>
        {/* VALIDATION MESSAGE */}
        {showMsg && (
          <div className="text-center mb-2">
            <div className="inline-block bg-white rounded-lg px-4 py-2 text-gray-900 text-sm font-semibold shadow-lg whitespace-pre-line">
              {msg}
            </div>
          </div>
        )}
        {/* SELECTED COUNT BADGE (FLOATS ON MOBILE) */}
        {selected.length > 0 && (
          <div className="fixed bottom-20 right-4 bg-amber-400 text-white px-4 py-2 rounded-full shadow font-bold text-md z-50 sm:static sm:mb-1 sm:rounded-lg">
            {selected.length} selected
          </div>
        )}
        {/* CARDS (Responsive) */}
        <div className="bg-white/10 backdrop-blur rounded-2xl p-4 mb-4 min-h-24">
          <h2 className="text-xl font-bold text-white mb-3 text-center">Your Hand</h2>
          <div className="flex flex-wrap gap-2 justify-center items-center">
            {hand.map((card, idx) => (
              <div
                key={card.id}
                data-card={card.id}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={(e) => handleDrop(e, idx)}
                className={`inline-block transition-all
                  ${dragOverIdx === idx && dragIdx !== null
                    ? "scale-110 bg-yellow-100 rounded"
                    : ""}
                  ${idsToHighlight.has(card.id)
                    ? "bg-green-200/30 ring-2 ring-green-400"
                    : ""}
                `}
              >
                <Card
                  card={card}
                  selected={selected.includes(card.id)}
                  onClick={toggleSelect}
                  onDragStart={e => handleDragStart(e, idx)}
                  onDragEnd={handleDragEnd}
                  dragging={dragIdx === idx}
                  dragOver={dragOverIdx === idx}
                />
              </div>
            ))}
          </div>
        </div>
        {/* FOUND COMBINATIONS */}
        {found.length > 0 && (
          <div className="bg-white/10 backdrop-blur rounded-xl p-3 mb-2">
            <div className="font-bold text-white text-center mb-1">Found Combinations</div>
            <div className="flex flex-wrap gap-2 justify-center">
              {found.map((group, i) => (
                <div key={i} className="bg-green-700 text-white px-3 py-1 rounded-full text-xs shadow">
                  {group.type === "sequence" ? "Seq" : "Set"}:{" "}
                  {group.cards.map(c => `${c.rank}${c.suit}`).join(" ")}
                  {" "}({group.points} pts)
                </div>
              ))}
            </div>
          </div>
        )}
        {/* FOOTER */}
        <footer className="mt-6 text-center text-green-200 text-xs">
          Built w/ React & Tailwind CSS, mobile optimized.
        </footer>
      </div>
    </main>
  );
}
/* git init
git add README.md
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/MohammedThathir1/Game.git
git push -u origin main */