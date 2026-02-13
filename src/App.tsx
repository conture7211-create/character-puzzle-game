import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { RefreshCw, Upload, Image as ImageIcon, Trophy, ChevronRight, Eye, Wand2 } from 'lucide-react';
import confetti from 'canvas-confetti';

interface Tile {
  id: number;
  currentPos: number;
  correctPos: number;
}

const DEFAULT_IMAGE = '/default-robot.png';

const App: React.FC = () => {
  const [imageUrl, setImageUrl] = useState<string | null>(DEFAULT_IMAGE);
  const [gridSize, setGridSize] = useState<number>(3);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [moves, setMoves] = useState(0);
  const [time, setTime] = useState(0);
  const [isGameStarted, setIsGameStarted] = useState(false);
  const [isSolved, setIsSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const timerRef = useRef<number | null>(null);

  const playWinSound = () => {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const notes = [
      { freq: 523.25, time: 0 },   // C5
      { freq: 659.25, time: 0.1 }, // E5
      { freq: 783.99, time: 0.2 }, // G5
      { freq: 1046.50, time: 0.4 } // C6
    ];

    notes.forEach(note => {
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(note.freq, audioCtx.currentTime + note.time);

      gainNode.gain.setValueAtTime(0, audioCtx.currentTime + note.time);
      gainNode.gain.linearRampToValueAtTime(0.2, audioCtx.currentTime + note.time + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + note.time + 0.3);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start(audioCtx.currentTime + note.time);
      oscillator.stop(audioCtx.currentTime + note.time + 0.3);
    });
  };

  const startTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setTime(0);
    timerRef.current = window.setInterval(() => {
      setTime(prev => prev + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const initGame = useCallback((image: string, size: number) => {
    const totalTiles = size * size;
    const newTiles: Tile[] = Array.from({ length: totalTiles }, (_, i) => ({
      id: i,
      currentPos: i,
      correctPos: i,
    }));

    setTiles(newTiles);
    setImageUrl(image);
    setMoves(0);
    setIsSolved(false);
    setIsGameStarted(false);
    stopTimer();
  }, []);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        initGame(reader.result as string, gridSize);
      };
      reader.readAsDataURL(file);
    }
  }, [gridSize, initGame]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    multiple: false
  });

  const shuffleTiles = () => {
    let currentTiles = [...tiles];
    const totalTiles = gridSize * gridSize;
    let emptyIdx = totalTiles - 1;

    // To ensure solvability, we perform a series of valid moves from the solved state
    for (let i = 0; i < 200; i++) {
      const row = Math.floor(emptyIdx / gridSize);
      const col = emptyIdx % gridSize;

      const neighbors = [];
      if (row > 0) neighbors.push(emptyIdx - gridSize);
      if (row < gridSize - 1) neighbors.push(emptyIdx + gridSize);
      if (col > 0) neighbors.push(emptyIdx - 1);
      if (col < gridSize - 1) neighbors.push(emptyIdx + 1);

      const randomNeighbor = neighbors[Math.floor(Math.random() * neighbors.length)];

      // Swap empty tile (last tile) with the random neighbor
      const neighborTileIdx = currentTiles.findIndex(t => t.currentPos === randomNeighbor);
      const emptyTileIdx = currentTiles.findIndex(t => t.currentPos === emptyIdx);

      currentTiles[neighborTileIdx].currentPos = emptyIdx;
      currentTiles[emptyTileIdx].currentPos = randomNeighbor;

      emptyIdx = randomNeighbor;
    }

    setTiles(currentTiles);
    setMoves(0);
    setIsSolved(false);
    setIsGameStarted(true);
    startTimer();
  };

  const handleTileClick = (tileIdx: number) => {
    if (!isGameStarted || isSolved) return;

    const tile = tiles[tileIdx];
    const emptyTile = tiles.find(t => t.id === (gridSize * gridSize - 1))!;

    const row = Math.floor(tile.currentPos / gridSize);
    const col = tile.currentPos % gridSize;
    const emptyRow = Math.floor(emptyTile.currentPos / gridSize);
    const emptyCol = emptyTile.currentPos % gridSize;

    const isAdjacent =
      (Math.abs(row - emptyRow) === 1 && col === emptyCol) ||
      (Math.abs(col - emptyCol) === 1 && row === emptyRow);

    if (isAdjacent) {
      const newTiles = [...tiles];
      const clickedPos = tile.currentPos;
      const emptyPos = emptyTile.currentPos;

      newTiles[tileIdx] = { ...tile, currentPos: emptyPos };
      newTiles[tiles.indexOf(emptyTile)] = { ...emptyTile, currentPos: clickedPos };

      setTiles(newTiles);
      setMoves(prev => prev + 1);

      // Check win condition
      const solved = newTiles.every(t => t.currentPos === t.correctPos);
      if (solved) {
        setIsSolved(true);
        stopTimer();
        playWinSound();
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 }
        });
      }
    }
  };

  const handleCheat = () => {
    if (!isGameStarted || isSolved) return;

    const solvedTiles = tiles.map(t => ({ ...t, currentPos: t.correctPos }));
    setTiles(solvedTiles);
    setIsSolved(true);
    stopTimer();
    playWinSound();
    confetti({
      particleCount: 200,
      spread: 100,
      origin: { y: 0.6 },
      colors: ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff']
    });
  };

  useEffect(() => {
    if (imageUrl) {
      initGame(imageUrl, gridSize);
    }
  }, [imageUrl, gridSize, initGame]);

  useEffect(() => {
    return () => stopTimer();
  }, []);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white p-4 md:p-8 flex flex-col items-center">
      <header className="mb-8 text-center">
        <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-pink-400 to-purple-500 bg-clip-text text-transparent">
          AI Character Puzzle
        </h1>
        <p className="text-slate-400 mt-2">나만의 로봇 캐릭터로 퍼즐을 맞춰보세요!</p>
      </header>

      {!imageUrl ? (
        <div
          {...getRootProps()}
          className={`w-full max-w-xl aspect-video border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all
            ${isDragActive ? 'border-pink-500 bg-pink-500/10' : 'border-slate-700 hover:border-slate-500 bg-slate-800/50'}`}
        >
          <input {...getInputProps()} />
          <Upload className="w-12 h-12 text-slate-500 mb-4" />
          <p className="text-lg font-medium">이미지를 드래그하거나 클릭하여 업로드하세요</p>
          <p className="text-slate-500 text-sm mt-2">로봇 이미지를 사용하면 더 재미있어요!</p>
        </div>
      ) : (
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Controls & Stats */}
          <div className="lg:order-2 space-y-6">
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
              <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-pink-400" /> 게임 설정
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="text-sm text-slate-400 mb-2 block">난이도 선택 (그리드)</label>
                  <div className="flex gap-2">
                    {[3, 4, 5].map(size => (
                      <button
                        key={size}
                        onClick={() => {
                          setGridSize(size);
                          initGame(imageUrl, size);
                        }}
                        className={`flex-1 py-2 rounded-lg font-medium transition-all ${gridSize === size
                          ? 'bg-pink-500 text-white'
                          : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                          }`}
                      >
                        {size}x{size}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-700 grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <p className="text-slate-400 text-xs uppercase tracking-wider">이동 횟수</p>
                    <p className="text-2xl font-bold font-mono">{moves}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-slate-400 text-xs uppercase tracking-wider">소요 시간</p>
                    <p className="text-2xl font-bold font-mono">{formatTime(time)}</p>
                  </div>
                </div>

                <button
                  onClick={shuffleTiles}
                  className="w-full py-3 bg-gradient-to-r from-pink-500 to-purple-600 rounded-xl font-bold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <RefreshCw className={`w-5 h-5 ${isGameStarted ? 'animate-spin' : ''}`} />
                  {isGameStarted ? '게임 재시작' : '게임 시작!'}
                </button>

                <button
                  onClick={() => setImageUrl(null)}
                  className="w-full py-2 text-slate-400 hover:text-white text-sm"
                >
                  다른 이미지 업로드
                </button>
              </div>
            </div>

            <div className="relative group">
              <div
                className="absolute inset-0 bg-pink-500/20 blur-xl opacity-0 group-hover:opacity-100 transition-opacity"
                onMouseEnter={() => setShowHint(true)}
                onMouseLeave={() => setShowHint(false)}
              ></div>
              <button
                onMouseEnter={() => setShowHint(true)}
                onMouseLeave={() => setShowHint(false)}
                className="w-full py-3 px-4 bg-slate-800 rounded-xl border border-slate-700 flex items-center justify-center gap-2 text-slate-300 group-hover:text-white transition-colors"
              >
                <Eye className="w-5 h-5" /> 원본 이미지 보기 (Hover)
              </button>
            </div>
          </div>

          {/* Puzzle Board */}
          <div className="lg:col-span-2 lg:order-1">
            <div className="relative aspect-square w-full bg-slate-800 rounded-2xl overflow-hidden border-4 border-slate-700 shadow-2xl">
              <div
                className="grid h-full w-full gap-1 p-1"
                style={{
                  gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
                  gridTemplateRows: `repeat(${gridSize}, 1fr)`
                }}
              >
                {tiles
                  .sort((a, b) => a.currentPos - b.currentPos)
                  .map((tile) => {
                    const isLastTile = tile.id === gridSize * gridSize - 1;
                    const row = Math.floor(tile.correctPos / gridSize);
                    const col = tile.correctPos % gridSize;

                    return (
                      <div
                        key={tile.id}
                        onClick={() => handleTileClick(tiles.findIndex(t => t.id === tile.id))}
                        className={`relative w-full h-full cursor-pointer transition-all duration-200 select-none overflow-hidden
                          ${isLastTile && !isSolved ? 'opacity-0 cursor-default' : 'hover:brightness-110 active:scale-95'}
                          ${isSolved ? 'cursor-default brightness-100' : ''}`}
                      >
                        {!isLastTile || isSolved ? (
                          <div
                            className="w-full h-full bg-no-repeat rounded-sm"
                            style={{
                              backgroundImage: `url(${imageUrl})`,
                              backgroundSize: `${gridSize * 100}%`,
                              backgroundPosition: `${(col / (gridSize - 1)) * 100}% ${(row / (gridSize - 1)) * 100}%`,
                            }}
                          />
                        ) : null}

                        {/* Tile index number for debugging or help (optional) */}
                        {/* <div className="absolute top-1 left-1 bg-black/50 text-[10px] px-1 rounded">{tile.id + 1}</div> */}
                      </div>
                    );
                  })}
              </div>

              {/* Solved Overlay */}
              {isSolved && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center animate-in fade-in zoom-in duration-500">
                  <div className="bg-slate-800 border-2 border-pink-500 rounded-3xl p-8 shadow-2xl">
                    <Trophy className="w-20 h-20 text-yellow-500 mb-4 mx-auto animate-bounce" />
                    <h2 className="text-3xl font-bold mb-2">축하합니다!</h2>
                    <p className="text-slate-400 mb-6">
                      {moves}번의 이동으로 {formatTime(time)}만에 완성하셨습니다.
                    </p>
                    <button
                      onClick={shuffleTiles}
                      className="px-8 py-3 bg-pink-500 hover:bg-pink-600 rounded-xl font-bold transform hover:scale-105 transition-all"
                    >
                      다시 도전하기
                    </button>
                  </div>
                </div>
              )}

              {/* Hint Overlay */}
              {showHint && !isSolved && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 pointer-events-none">
                  <img src={imageUrl} alt="Hint" className="max-w-full max-h-full rounded-lg shadow-2xl border-4 border-pink-500/50" />
                  <div className="absolute bottom-4 bg-pink-500 text-white px-4 py-1 rounded-full text-sm font-bold animate-pulse">
                    HINT: 원본 이미지
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Footer Info */}
      <div className="mt-12 text-slate-500 text-sm flex items-center gap-4">
        <div className="flex items-center gap-1"><ChevronRight className="w-4 h-4" /> React 18</div>
        <div className="flex items-center gap-1"><ChevronRight className="w-4 h-4" /> Vite</div>
        <div className="flex items-center gap-1"><ChevronRight className="w-4 h-4" /> Tailwind CSS</div>
      </div>

      {/* Cheat Button for Testing */}
      {isGameStarted && !isSolved && (
        <button
          onClick={handleCheat}
          className="fixed bottom-4 right-4 p-3 bg-white/5 hover:bg-white/10 text-slate-500 hover:text-pink-400 rounded-full transition-all duration-300 group z-[100]"
          title="개발자 치트: 퍼즐 즉시 완성"
        >
          <Wand2 className="w-6 h-6 group-hover:scale-110" />
          <span className="absolute right-full mr-3 top-1/2 -translate-y-1/2 bg-slate-800 text-white text-xs py-1 px-2 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap pointer-events-none transition-opacity">
            즉시 완성 (치트)
          </span>
        </button>
      )}
    </div>
  );
};

export default App;
