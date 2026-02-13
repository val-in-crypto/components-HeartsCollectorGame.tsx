'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';

// Types
interface Heart {
  id: number;
  x: number;
  y: number;
  vx: number; // horizontal drift velocity
  floatOffset: number; // for gentle bobbing
  floatPhase: number; // oscillation phase
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  createdAt: number;
}

interface GameState {
  hearts: Heart[];
  score: number;
  gameWon: boolean;
  basketX: number;
  basketTargetX: number;
  floatingTexts: FloatingText[];
}

// Constants
const GAME_WIDTH = 400;
const GAME_HEIGHT = 600;
const BASKET_WIDTH = 80;
const BASKET_HEIGHT = 50;
const HEART_SIZE = 32;
const SPAWN_INTERVAL = 1000; // ms
const VICTORY_SCORE = 14;
const ANIMATION_DURATION = 0.3; // seconds for +1 text
const BASKET_INERTIA = 0.2; // lower = more delay/inertia

export interface HeartsCollectorGameHandle {
  onClaimReward?: () => void;
}

const HeartsCollectorGame = React.forwardRef<
  HeartsCollectorGameHandle,
  { onClaimReward?: () => void }
>(({ onClaimReward }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number>();
  const gameStateRef = useRef<GameState>({
    hearts: [],
    score: 0,
    gameWon: false,
    basketX: GAME_WIDTH / 2 - BASKET_WIDTH / 2,
    basketTargetX: GAME_WIDTH / 2 - BASKET_WIDTH / 2,
    floatingTexts: [],
  });
  const [gameState, setGameState] = useState<GameState>(gameStateRef.current);
  const lastSpawnRef = useRef<number>(Date.now());
  const nextHeartIdRef = useRef<number>(0);
  const nextFloatingTextIdRef = useRef<number>(0);
  const pointerXRef = useRef<number>(GAME_WIDTH / 2);

  // Pointer event handlers
  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    pointerXRef.current = Math.max(0, Math.min(x, GAME_WIDTH));
  }, []);

  const handlePointerLeave = useCallback(() => {
    // Keep last known position
  }, []);

  // Add floating text for score increase
  const addFloatingText = (x: number, y: number) => {
    const id = nextFloatingTextIdRef.current++;
    const newText: FloatingText = {
      id,
      x,
      y,
      createdAt: Date.now(),
    };
    gameStateRef.current.floatingTexts.push(newText);
  };

  // Spawn new heart
  const spawnHeart = () => {
    if (gameStateRef.current.gameWon) return;

    const id = nextHeartIdRef.current++;
    const newHeart: Heart = {
      id,
      x: Math.random() * (GAME_WIDTH - HEART_SIZE),
      y: -HEART_SIZE,
      vx: (Math.random() - 0.5) * 0.5, // gentle horizontal drift
      floatOffset: 0,
      floatPhase: Math.random() * Math.PI * 2,
    };
    gameStateRef.current.hearts.push(newHeart);
  };

  // AABB collision detection
  const checkCollision = (
    heartX: number,
    heartY: number,
    basketX: number,
    basketY: number
  ): boolean => {
    return (
      heartX < basketX + BASKET_WIDTH &&
      heartX + HEART_SIZE > basketX &&
      heartY < basketY + BASKET_HEIGHT &&
      heartY + HEART_SIZE > basketY
    );
  };

  // Animation loop
  useEffect(() => {
    const animate = () => {
      const state = gameStateRef.current;
      const now = Date.now();

      // Spawn hearts
      if (now - lastSpawnRef.current > SPAWN_INTERVAL) {
        spawnHeart();
        lastSpawnRef.current = now;
      }

      // Update basket position with inertia
      state.basketTargetX = Math.max(
        0,
        Math.min(pointerXRef.current - BASKET_WIDTH / 2, GAME_WIDTH - BASKET_WIDTH)
      );
      state.basketX +=
        (state.basketTargetX - state.basketX) * BASKET_INERTIA;

      // Update hearts
      state.hearts = state.hearts.filter((heart) => {
        // Move heart
        heart.x += heart.vx;
        heart.y += 1.5; // gentle downward drift

        // Gentle floating bobbing
        heart.floatPhase += 0.05;
        heart.floatOffset = Math.sin(heart.floatPhase) * 3;

        // Check collision with basket
        const basketY = GAME_HEIGHT - BASKET_HEIGHT - 20;
        if (checkCollision(heart.x, heart.y, state.basketX, basketY)) {
          // Add floating text
          addFloatingText(heart.x + HEART_SIZE / 2, heart.y);

          // Increment score
          state.score++;

          // Check win condition
          if (state.score >= VICTORY_SCORE) {
            state.gameWon = true;
          }

          return false; // Remove heart
        }

        // Remove heart if off-screen
        return heart.y < GAME_HEIGHT + HEART_SIZE;
      });

      // Update floating texts
      state.floatingTexts = state.floatingTexts.filter((text) => {
        const age = (now - text.createdAt) / 1000; // seconds
        return age < ANIMATION_DURATION;
      });

      // Update state
      setGameState({ ...state });

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  const handleClaimReward = () => {
    onClaimReward?.();
  };

  const basketY = GAME_HEIGHT - BASKET_HEIGHT - 20;

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-purple-100 to-pink-100 p-4">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-bold text-pink-700 mb-2">Hearts Collector</h1>
        <p className="text-lg text-purple-600">Collect 14 hearts for a free month!</p>
      </div>

      {/* Score Display */}
      <div className="mb-4 flex items-center justify-center gap-2">
        <span className="text-5xl">❤️</span>
        <span className="text-4xl font-bold text-pink-600">{gameState.score}</span>
        <span className="text-xl text-gray-600">/ {VICTORY_SCORE}</span>
      </div>

      {/* Game Container */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="relative bg-white rounded-lg shadow-xl overflow-hidden cursor-none select-none"
        style={{
          width: `${GAME_WIDTH}px`,
          height: `${GAME_HEIGHT}px`,
          touchAction: 'none',
        }}
      >
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-purple-50 to-pink-50" />

        {/* Hearts */}
        {gameState.hearts.map((heart) => (
          <div
            key={heart.id}
            className="absolute text-3xl transition-none"
            style={{
              left: `${heart.x}px`,
              top: `${heart.y + heart.floatOffset}px`,
              width: `${HEART_SIZE}px`,
              height: `${HEART_SIZE}px`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
            }}
          >
            💗
          </div>
        ))}

        {/* Floating +1 Texts */}
        {gameState.floatingTexts.map((text) => {
          const age = (Date.now() - text.createdAt) / 1000;
          const progress = Math.min(age / ANIMATION_DURATION, 1);
          const opacity = 1 - progress;
          const yOffset = progress * 40;

          return (
            <div
              key={text.id}
              className="absolute font-bold text-lg pointer-events-none"
              style={{
                left: `${text.x}px`,
                top: `${text.y - yOffset}px`,
                transform: 'translate(-50%, -50%)',
                color: '#ec4899',
                opacity,
                fontWeight: 'bold',
                fontSize: '20px',
              }}
            >
              +1
            </div>
          );
        })}

        {/* Basket */}
        <div
          className="absolute transition-none"
          style={{
            left: `${gameState.basketX}px`,
            top: `${basketY}px`,
            width: `${BASKET_WIDTH}px`,
            height: `${BASKET_HEIGHT}px`,
          }}
        >
          <div className="w-full h-full flex items-center justify-center text-4xl">
            🧺
          </div>
        </div>

        {/* Victory Modal */}
        {gameState.gameWon && (
          <div className="absolute inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-2xl p-8 text-center max-w-sm">
              <div className="text-6xl mb-4">✨</div>
              <h2 className="text-3xl font-bold text-pink-600 mb-4">You Won!</h2>
              <p className="text-gray-700 mb-6 text-lg">
                You collected all 14 hearts! 🎉
              </p>
              <p className="text-2xl font-bold text-purple-600 mb-8">
                1 Month Free Subscription
              </p>
              <button
                onClick={handleClaimReward}
                className="w-full bg-gradient-to-r from-pink-500 to-purple-500 hover:from-pink-600 hover:to-purple-600 text-white font-bold py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-105 active:scale-95"
              >
                Claim Your Reward
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="mt-6 text-center text-gray-600 max-w-md">
        <p className="mb-2">📱 Drag your finger or mouse left/right to move the basket</p>
        <p>Collect the floating hearts to unlock your reward!</p>
      </div>
    </div>
  );
});

HeartsCollectorGame.displayName = 'HeartsCollectorGame';

export default HeartsCollectorGame;
