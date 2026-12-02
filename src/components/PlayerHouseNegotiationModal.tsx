import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Handshake,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { Language } from '../types/game';
import { ManagerTransferTarget } from '../types/manager';
import { soundEngine } from '../game/sound';
import { analyzeNegotiationChat } from '../utils/managerNlu';

interface PlayerHouseNegotiationModalProps {
  open: boolean;
  lang: Language;
  clubName: string;
  clubColor: string;
  budget: number;
  target: ManagerTransferTarget | null;
  onClose: () => void;
  onSignPlayer: (target: ManagerTransferTarget, finalFee: number) => void;
}

function drawManagerSeated(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gesturing: number
) {
  // Beige trousers & brown shoes (Left Sofa, facing right-down)
  ctx.fillStyle = '#a8967c';
  ctx.beginPath();
  ctx.roundRect(x - 10, y + 6, 36, 13, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + 14, y + 12, 13, 28, 5);
  ctx.fill();
  ctx.fillStyle = '#1f1916';
  ctx.beginPath();
  ctx.ellipse(x + 25, y + 42, 9, 4.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Dark Navy Blazer & White Collared Shirt
  ctx.fillStyle = '#242f40';
  ctx.beginPath();
  ctx.roundRect(x - 18, y - 40, 34, 48, 9);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(x - 3, y - 39);
  ctx.lineTo(x + 9, y - 39);
  ctx.lineTo(x + 3, y - 16);
  ctx.closePath();
  ctx.fill();

  // Gesturing Arm + Hand
  ctx.strokeStyle = '#242f40';
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 10, y - 30);
  ctx.lineTo(x + 26, y - 14 + Math.sin(gesturing) * 4);
  ctx.stroke();
  ctx.fillStyle = '#dfb38c';
  ctx.beginPath();
  ctx.arc(x + 27, y - 14 + Math.sin(gesturing) * 4, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Neck + Head + Styled Hair (Manager)
  ctx.fillStyle = '#dfb38c';
  ctx.fillRect(x - 4, y - 47, 9, 9);
  ctx.beginPath();
  ctx.ellipse(x + 1, y - 56, 12, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4b5563';
  ctx.beginPath();
  ctx.ellipse(x - 1, y - 64, 13, 7.5, -0.15, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
}

function drawFacelessPlayerSeated(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tracksuitColor: string,
  gesturing: number
) {
  // Club tracksuit pants & white sneakers (Right Sofa, facing left-down)
  ctx.fillStyle = tracksuitColor;
  ctx.beginPath();
  ctx.roundRect(x - 28, y + 6, 36, 13, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - 28, y + 12, 13, 29, 5);
  ctx.fill();
  // White side stripe
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 24, y + 14);
  ctx.lineTo(x - 24, y + 38);
  ctx.stroke();
  // White sneakers
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(x - 27, y + 43, 9.5, 4.5, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Club tracksuit jacket + crest
  ctx.fillStyle = tracksuitColor;
  ctx.beginPath();
  ctx.roundRect(x - 16, y - 40, 34, 48, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 34);
  ctx.lineTo(x - 20, y - 15 + Math.sin(gesturing) * 3);
  ctx.stroke();
  // Club Crest Badge on chest
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + 4, y - 24, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Arms folded lightly in lap
  ctx.strokeStyle = tracksuitColor;
  ctx.lineWidth = 8.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 30);
  ctx.lineTo(x - 21, y - 10 + Math.sin(gesturing) * 3);
  ctx.stroke();
  ctx.fillStyle = '#f1ede6';
  ctx.beginPath();
  ctx.arc(x - 21, y - 9 + Math.sin(gesturing) * 3, 4.4, 0, Math.PI * 2);
  ctx.fill();

  // SMOOTH BLANK FACELESS HEAD (Zero eyes/nose/mouth — matching reference image)
  ctx.fillStyle = '#e7e2d9';
  ctx.fillRect(x - 4, y - 47, 8, 9);
  ctx.fillStyle = '#f5f2eb';
  ctx.beginPath();
  ctx.ellipse(x, y - 57, 12.2, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawAgentSeated(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gesturing: number
) {
  // Charcoal suit trousers & shoes
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.roundRect(x - 26, y + 6, 35, 13, 6);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - 26, y + 12, 13, 28, 5);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(x - 25, y + 42, 9, 4.5, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Suit Jacket + Tie
  ctx.fillStyle = '#293548';
  ctx.beginPath();
  ctx.roundRect(x - 15, y - 40, 33, 48, 9);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 39);
  ctx.lineTo(x + 4, y - 39);
  ctx.lineTo(x - 1, y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - 2.2, y - 36, 2.5, 16);

  // Open Dark Contract Folder in Agent's hands
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(x - 32, y - 16 + Math.sin(gesturing) * 2, 22, 14, 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Head + Hair
  ctx.fillStyle = '#dcb088';
  ctx.fillRect(x - 4, y - 47, 8, 9);
  ctx.beginPath();
  ctx.ellipse(x - 1, y - 56, 11.5, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f1a17';
  ctx.beginPath();
  ctx.ellipse(x + 1, y - 64, 12.2, 7.2, 0.12, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
}

export const PlayerHouseNegotiationModal: React.FC<
  PlayerHouseNegotiationModalProps
> = ({
  open,
  lang,
  clubName,
  clubColor,
  budget,
  target,
  onClose,
  onSignPlayer,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [feeOffer, setFeeOffer] = useState(200_000);
  const [salaryOffer, setSalaryOffer] = useState(40_000);
  const [releaseClauseOffer, setReleaseClauseOffer] = useState(350_000);
  const contractYears = 3; // Handled silently without displaying contract years UI
  const [roleOffer, setRoleOffer] = useState<'key' | 'rotation'>('key');
  const [chatInput, setChatInput] = useState('');
  const [turn, setTurn] = useState(1);
  const [mood, setMood] = useState(72);
  const [askPriceDelta, setAskPriceDelta] = useState(0);
  const [askWageDelta, setAskWageDelta] = useState(0);
  const [status, setStatus] = useState<'active' | 'agreed' | 'signing' | 'walkout'>('active');
  const signTimerRef = useRef<number | null>(null);
  const [latestBubble, setLatestBubble] = useState<{
    speaker: 'manager' | 'player' | 'agent';
    ar: string;
    en: string;
  }>({
    speaker: 'player',
    ar: 'اللاعب: سعيد بوجودي هنا، لكن العرض يحتاج لتحسين.',
    en: 'Player: Glad to host you here, though the terms need improving.',
  });

  useEffect(() => {
    if (!open || !target) return;
    const initFee = Math.max(80_000, Math.round((target.askingPrice * 0.9) / 1000) * 1000);
    setFeeOffer(initFee);
    setSalaryOffer(target.desiredSalary);
    setReleaseClauseOffer(Math.max(150_000, Math.round((initFee * 1.4) / 1000) * 1000));
    setRoleOffer('key');
    setTurn(1);
    setMood(72);
    setAskPriceDelta(0);
    setAskWageDelta(0);
    setChatInput('');
    setStatus('active');
    if (signTimerRef.current) {
      window.clearTimeout(signTimerRef.current);
      signTimerRef.current = null;
    }
    setLatestBubble({
      speaker: 'player',
      ar: 'سعيد بوجودي هنا، لكن العرض يحتاج لتحسين.',
      en: `Happy to host you for ${clubName}, though the terms need improving.`,
    });
  }, [open, target, clubName]);

  useEffect(() => {
    return () => {
      if (signTimerRef.current) {
        window.clearTimeout(signTimerRef.current);
        signTimerRef.current = null;
      }
    };
  }, []);

  // Isometric Sunlit 2.5D Living Room Scene OR Animated 2.5D Podium Signing Ceremony
  useEffect(() => {
    if (!open || !target) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const drawRoom = (now: number) => {
      const t = (now - start) / 1000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }
      const w = canvas.width;
      const h = canvas.height;
      if (w <= 0 || h <= 0) {
        rafId = requestAnimationFrame(drawRoom);
        return;
      }

      if (status === 'signing') {
        // Animated 2.5D Official Stadium Press Podium Signing Ceremony
        const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
        bgGrad.addColorStop(0, '#070e22');
        bgGrad.addColorStop(0.6, '#121d38');
        bgGrad.addColorStop(1, '#090d16');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Glowing Stadium Press Floodlights & Backdrop Board
        const glowL = ctx.createRadialGradient(w * 0.25, h * 0.14, 10, w * 0.25, h * 0.14, w * 0.32);
        glowL.addColorStop(0, 'rgba(250, 204, 21, 0.25)');
        glowL.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = glowL;
        ctx.fillRect(0, 0, w, h);

        // Sponsor Wall Behind Podium
        ctx.fillStyle = '#0c1630';
        ctx.beginPath();
        ctx.roundRect(w * 0.14, h * 0.08, w * 0.72, h * 0.44, 14);
        ctx.fill();
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Diagonal Sponsor Stripes + Club Title
        ctx.fillStyle = clubColor || '#16a34a';
        ctx.fillRect(w * 0.14, h * 0.13, w * 0.72, 10);
        ctx.fillStyle = '#facc15';
        ctx.font = '900 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${clubName} · OFFICIAL PRESENTATION`, w * 0.5, h * 0.24);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '800 13px sans-serif';
        ctx.fillText(
          `${lang === 'ar' ? target.nameAr : target.nameEn} · OVR ${target.rating} · ${contractYears}Y`,
          w * 0.5,
          h * 0.31
        );

        // Elevated Red/Gold Ceremony Carpet Stage
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(w * 0.06, h * 0.72);
        ctx.lineTo(w * 0.94, h * 0.72);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#d4af37';
        ctx.fillRect(w * 0.06, h * 0.71, w * 0.88, 5);

        // Standing Manager (Left) + Standing Faceless New Signing (Center-Right) behind podium
        const wave = Math.sin(t * 4.5) * 4;
        // Manager Torso standing
        ctx.fillStyle = '#242f40';
        ctx.beginPath();
        ctx.roundRect(w * 0.28 - 22, h * 0.37, 44, 62, 10);
        ctx.fill();
        ctx.strokeStyle = '#242f40';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w * 0.28 + 16, h * 0.42);
        ctx.lineTo(w * 0.36, h * 0.48 + wave);
        ctx.stroke();
        ctx.fillStyle = '#dfb38c';
        ctx.beginPath();
        ctx.ellipse(w * 0.28, h * 0.31, 13, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4b5563';
        ctx.beginPath();
        ctx.ellipse(w * 0.28, h * 0.27, 14, 7, 0, Math.PI * 0.9, Math.PI * 2.1);
        ctx.fill();

        // New Signing Faceless Player in Club Jersey holding pen
        const px = w * 0.54;
        const py = h * 0.37;
        ctx.fillStyle = clubColor || '#15803d';
        ctx.beginPath();
        ctx.roundRect(px - 23, py, 46, 64, 11);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Smooth Faceless Head
        ctx.fillStyle = '#f5f2eb';
        ctx.beginPath();
        ctx.ellipse(px, py - 21, 13, 15.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15,23,42,0.5)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Signing Pen Arm Moving Across Contract Paper
        const signProgress = Math.min(1, t / 1.8);
        const penX = px - 12 + Math.sin(t * 14) * 9 * signProgress;
        const penY = h * 0.56 + Math.cos(t * 10) * 3;
        ctx.strokeStyle = clubColor || '#15803d';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - 18, py + 18);
        ctx.lineTo(penX, penY);
        ctx.stroke();

        // Agent on Right clapping
        ctx.fillStyle = '#293548';
        ctx.beginPath();
        ctx.roundRect(w * 0.74 - 20, h * 0.39, 40, 58, 10);
        ctx.fill();
        ctx.fillStyle = '#dcb088';
        ctx.beginPath();
        ctx.ellipse(w * 0.74, h * 0.33, 12, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        // Front Mahogany Press Podium Table
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(w * 0.21, h * 0.53, w * 0.58, h * 0.22, 10);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Official White Contract Sheet + Animated Signature Line + Golden Pen
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.roundRect(w * 0.44, h * 0.545, 76, 40, 4);
        ctx.fill();
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.46, h * 0.578);
        ctx.quadraticCurveTo(
          w * 0.49,
          h * 0.562,
          w * 0.46 + 44 * signProgress,
          h * 0.575 + Math.sin(t * 8) * 3
        );
        ctx.stroke();
        // Pen tip
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(penX, penY);
        ctx.lineTo(penX + 10, penY - 14);
        ctx.stroke();

        // Club Microphones on Podium
        for (const mx of [w * 0.31, w * 0.65]) {
          ctx.fillStyle = '#111827';
          ctx.fillRect(mx - 2, h * 0.47, 4, 24);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(mx, h * 0.465, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Camera Flashes & Gold Celebration Confetti
        if (Math.sin(t * 11) > 0.72) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.arc(w * (0.18 + ((Math.floor(t * 7) * 29) % 64) / 100), h * 0.84, 34, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let c = 0; c < 26; c++) {
          const cx = ((c * 97 + t * 55 * (c % 2 === 0 ? 1 : -0.6)) % w + w) % w;
          const cy = ((c * 53 + t * (90 + (c % 5) * 22)) % (h * 0.86));
          ctx.fillStyle = c % 3 === 0 ? '#facc15' : c % 3 === 1 ? '#22d3ee' : clubColor || '#10b981';
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * 3 + c);
          ctx.fillRect(-4, -2, 8, 4);
          ctx.restore();
        }

        rafId = requestAnimationFrame(drawRoom);
        return;
      }

      // 1. Warm Cream/Beige Sunlit Walls
      const wallGrad = ctx.createLinearGradient(0, 0, w, h * 0.45);
      wallGrad.addColorStop(0, '#efe6d5');
      wallGrad.addColorStop(0.5, '#e2d3bc');
      wallGrad.addColorStop(1, '#c9b69c');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Isometric Hardwood Plank Floor
      ctx.fillStyle = '#c59c6c';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.34);
      ctx.lineTo(w * 0.46, h * 0.08);
      ctx.lineTo(w, h * 0.36);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Floor Planks
      ctx.strokeStyle = 'rgba(110, 72, 34, 0.25)';
      ctx.lineWidth = 1.5;
      for (let i = -8; i < 18; i++) {
        ctx.beginPath();
        ctx.moveTo(i * w * 0.09, h * 0.22);
        ctx.lineTo(i * w * 0.09 - w * 0.42, h);
        ctx.stroke();
      }

      // Window Daylight + Cream Curtains (Top Left)
      ctx.fillStyle = '#f8f5ef';
      ctx.fillRect(0, 0, w * 0.22, h * 0.26);
      ctx.fillStyle = '#d6c6ad';
      ctx.fillRect(w * 0.2, 0, w * 0.07, h * 0.28);

      // Potted Plant (Top Center-Left)
      ctx.fillStyle = '#e5e0d8';
      ctx.beginPath();
      ctx.roundRect(w * 0.42, h * 0.06, 36, 44, 6);
      ctx.fill();
      ctx.fillStyle = '#3f6212';
      for (let l = -2; l <= 2; l++) {
        ctx.beginPath();
        ctx.ellipse(w * 0.44 + l * 10, h * 0.03, 9, 20, l * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // Framed Wall Art (Top Right)
      ctx.fillStyle = '#f5f0e6';
      ctx.fillRect(w * 0.78, 0, w * 0.2, h * 0.14);
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 4;
      ctx.strokeRect(w * 0.78, 0, w * 0.2, h * 0.14);

      // Warm Area Rug in Center
      ctx.save();
      ctx.fillStyle = '#e8dfd1';
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.68);
      ctx.lineTo(w * 0.56, h * 0.48);
      ctx.lineTo(w * 0.88, h * 0.7);
      ctx.lineTo(w * 0.52, h * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d2c5b1';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Left Plush Grey Sofa (Manager)
      ctx.fillStyle = '#8b8f96';
      ctx.beginPath();
      ctx.roundRect(w * 0.12, h * 0.31, w * 0.24, h * 0.29, 14);
      ctx.fill();
      ctx.fillStyle = '#a3a7ae';
      ctx.beginPath();
      ctx.roundRect(w * 0.15, h * 0.44, w * 0.2, h * 0.16, 10);
      ctx.fill();

      // Right Plush Grey Sofa (Player + Agent)
      ctx.fillStyle = '#8b8f96';
      ctx.beginPath();
      ctx.roundRect(w * 0.54, h * 0.23, w * 0.4, h * 0.32, 16);
      ctx.fill();
      ctx.fillStyle = '#a3a7ae';
      ctx.beginPath();
      ctx.roundRect(w * 0.55, h * 0.38, w * 0.37, h * 0.18, 12);
      ctx.fill();
      // Cushion behind player
      ctx.fillStyle = '#c8b392';
      ctx.beginPath();
      ctx.roundRect(w * 0.55, h * 0.3, 28, 34, 6);
      ctx.fill();

      // Draw Manager (Left), Faceless Player (Center-Right), Agent (Far Right)
      drawManagerSeated(ctx, w * 0.26, h * 0.43, t * 2.1);

      if (status !== 'walkout') {
        drawFacelessPlayerSeated(
          ctx,
          w * 0.65,
          h * 0.37,
          clubColor || '#15803d',
          t * 1.9 + 1.1
        );
        drawAgentSeated(ctx, w * 0.81, h * 0.44, t * 1.7 + 2.3);
      }

      // Isometric Wooden Coffee Table (Center)
      ctx.fillStyle = '#9a683a';
      ctx.beginPath();
      ctx.moveTo(w * 0.28, h * 0.72);
      ctx.lineTo(w * 0.52, h * 0.58);
      ctx.lineTo(w * 0.74, h * 0.71);
      ctx.lineTo(w * 0.5, h * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5c3a1d';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Table legs
      ctx.fillStyle = '#5c3a1d';
      ctx.fillRect(w * 0.29, h * 0.73, 7, 32);
      ctx.fillRect(w * 0.49, h * 0.85, 8, 34);
      ctx.fillRect(w * 0.71, h * 0.72, 7, 32);

      // Tablet on Coffee Table displaying Green Soccer Pitch
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(w * 0.4, h * 0.7);
      ctx.lineTo(w * 0.5, h * 0.64);
      ctx.lineTo(w * 0.59, h * 0.695);
      ctx.lineTo(w * 0.49, h * 0.755);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.moveTo(w * 0.418, h * 0.7);
      ctx.lineTo(w * 0.5, h * 0.652);
      ctx.lineTo(w * 0.572, h * 0.695);
      ctx.lineTo(w * 0.49, h * 0.742);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Coffee Cup on Saucer on Table
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(w * 0.63, h * 0.72, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f230f';
      ctx.beginPath();
      ctx.ellipse(w * 0.63, h * 0.712, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(drawRoom);
    };

    rafId = requestAnimationFrame(drawRoom);
    return () => cancelAnimationFrame(rafId);
  }, [open, target, clubColor, clubName, lang, status]);

  if (!open || !target) return null;

  const isRtl = lang === 'ar';
  const currentWage = Math.max(10_000, Math.round((target.currentWage || target.desiredSalary * 0.72) / 1000) * 1000);
  const effectiveAskPrice = Math.max(50_000, target.askingPrice + askPriceDelta);
  const effectiveDesiredWage = Math.max(15_000, target.desiredSalary + askWageDelta);

  const handleSendChat = () => {
    if (!chatInput.trim() || status !== 'active') return;
    soundEngine.playClick();
    const userMsg = chatInput.trim();
    setChatInput('');

    const nlu = analyzeNegotiationChat(userMsg, target, roleOffer);
    const nextMood = Math.max(0, Math.min(100, mood + nlu.moodShift));
    setMood(nextMood);

    // Typed chat updates BOTH mood and player's asking demands
    if (nlu.moodShift >= 6 || nlu.scoreDelta > 6) {
      setAskPriceDelta((d) => Math.max(-Math.round(target.askingPrice * 0.18), d - 10_000));
      setAskWageDelta((d) => Math.max(-Math.round(target.desiredSalary * 0.16), d - 3_000));
    } else if (nlu.moodShift <= -5) {
      setAskPriceDelta((d) => d + 15_000);
      setAskWageDelta((d) => d + 5_000);
    }

    const isAgentReply =
      nlu.replyAr.startsWith('الوكيل') || nlu.replyEn.startsWith('Agent');
    setLatestBubble({
      speaker: isAgentReply ? 'agent' : 'player',
      ar: nlu.replyAr.replace(/^(اللاعب|الوكيل):\s*/, ''),
      en: nlu.replyEn.replace(/^(Player|Agent):\s*/, ''),
    });

    if (nlu.instantWalkout || nextMood <= 12) {
      soundEngine.playMiss();
      setStatus('walkout');
    } else if (nlu.scoreDelta > 10 && nextMood >= 78) {
      setFeeOffer((prev) => Math.max(60_000, prev - 10_000));
    }
  };

  const handleSubmitOffer = () => {
    soundEngine.playClick();
    if (feeOffer > budget) {
      setLatestBubble({
        speaker: 'agent',
        ar: 'المبلغ المعروض يتجاوز ميزانية النادي الحالية!',
        en: 'Offered fee exceeds your current club budget!',
      });
      return;
    }

    const feeRatio = feeOffer / Math.max(1, effectiveAskPrice);
    const salaryRatio = salaryOffer / Math.max(1, effectiveDesiredWage);
    const clauseBonus = releaseClauseOffer >= feeOffer * 1.15 ? 4 : -4;
    let score = feeRatio * 55 + salaryRatio * 34 + (mood - 64) * 0.3 + clauseBonus;
    if (target.personality === 'ambitious' && roleOffer === 'key') score += 13;
    if (target.personality === 'mercenary' && salaryRatio >= 1.1) score += 14;
    if (contractYears >= 3 && contractYears <= 4) score += 5;

    if (score >= 92) {
      soundEngine.playVictory();
      setMood(98);
      setStatus('agreed');
      setLatestBubble({
        speaker: 'player',
        ar: `اتفقنا! سعيد جداً بالتوقيع مع ${clubName}!`,
        en: `Deal agreed! Thrilled to sign with ${clubName}!`,
      });
    } else if (turn >= 3 || score < 54) {
      soundEngine.playMiss();
      setMood(10);
      setStatus('walkout');
      setLatestBubble({
        speaker: 'agent',
        ar: 'نعتذر، العرض لا يناسب تطلعاتنا.. المفاوضات انتهت!',
        en: 'Sorry, the offer falls short — talks are closed!',
      });
    } else {
      const nextMood = Math.max(24, mood - (score < 74 ? 14 : 5));
      setMood(nextMood);
      setTurn((t) => t + 1);
      const askBump = Math.round((effectiveAskPrice * (score < 74 ? 1.04 : 0.96)) / 1000) * 1000;
      setLatestBubble({
        speaker: 'player',
        ar: `نطلب ${askBump.toLocaleString()} 💰 وراتب ${effectiveDesiredWage.toLocaleString()} (جولة ${turn}/3)`,
        en: `Looking for ~${askBump.toLocaleString()} 💰 & ${effectiveDesiredWage.toLocaleString()} wage (${turn}/3)`,
      });
    }
  };

  return (
    <div
      dir="ltr"
      className="fixed inset-0 z-[95] flex h-full w-full overflow-hidden bg-[#081022]"
    >
      {/* LEFT PANEL (REF IMAGE 2): 'تفاصيل المفاوضات' WITHOUT CONTRACT YEARS */}
      <aside
        dir={isRtl ? 'rtl' : 'ltr'}
        className="flex h-full w-[245px] shrink-0 flex-col justify-between overflow-y-auto border-r-2 border-[#d4af37]/65 bg-gradient-to-b from-[#111c33] via-[#0d1629] to-[#080f1e] p-2.5 shadow-2xl sm:w-[275px]"
      >
        <div className="space-y-2">
          <div className="border-b border-white/10 pb-1.5 text-center text-sm font-black text-[#f3d26b]">
            {isRtl ? 'تفاصيل المفاوضات' : 'Negotiation Details'}
          </div>

          {/* 1. Current Weekly Wage */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#0a1120]/85 px-3 py-2">
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-300">
                {isRtl ? 'الراتب الأسبوعي الحالي:' : 'Current Weekly Wage:'}
              </div>
              <div className="font-display text-sm font-black text-[#f3d26b] tabular-nums">
                {currentWage.toLocaleString()} 💰
              </div>
            </div>
            <Coins className="h-6 w-6 shrink-0 text-[#facc15]" />
          </div>

          {/* 2. Weekly Wage Offer (With +/- AND Direct Numeric Input) */}
          <div className="rounded-xl border border-white/15 bg-[#0a1120]/85 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-300">
                  {isRtl
                    ? `الراتب المعروض (المطلوب ${effectiveDesiredWage.toLocaleString()}):`
                    : `Weekly Wage (Asked ${effectiveDesiredWage.toLocaleString()}):`}
                </div>
                <div className="font-display text-sm font-black text-[#facc15] tabular-nums">
                  {salaryOffer.toLocaleString()} 💰
                </div>
              </div>
              <Coins className="h-5 w-5 shrink-0 text-[#facc15]" />
            </div>
            {status === 'active' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSalaryOffer((v) => Math.max(10_000, v - 5_000))}
                  className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-black text-white hover:bg-white/20"
                >
                  -
                </button>
                <input
                  type="number"
                  min={5000}
                  step={1000}
                  value={salaryOffer}
                  onChange={(e) => {
                    const n = Math.max(0, Number(e.target.value) || 0);
                    setSalaryOffer(n);
                  }}
                  className="h-7 min-w-0 flex-1 rounded-lg border border-white/15 bg-black/55 px-2 text-center font-display text-xs font-black text-white outline-none focus:border-[#d4af37] tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setSalaryOffer((v) => Math.min(350_000, v + 5_000))}
                  className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-black text-white hover:bg-white/20"
                >
                  +
                </button>
              </div>
            )}
          </div>

          {/* 3. Potential Bonuses / Squad Role */}
          <div className="rounded-xl border border-white/15 bg-[#0a1120]/85 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-slate-200">
                {isRtl ? 'المكافآت المحتملة' : 'Potential Bonuses'}
              </span>
              <Handshake className="h-5 w-5 text-[#facc15]" />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={status !== 'active'}
                onClick={() => setRoleOffer('key')}
                className={`rounded-lg border py-1 text-[10px] font-black transition ${
                  roleOffer === 'key'
                    ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#f3d26b]'
                    : 'border-white/10 bg-black/40 text-slate-300'
                }`}
              >
                {isRtl ? 'نجم أساسي' : 'Key Player'}
              </button>
              <button
                type="button"
                disabled={status !== 'active'}
                onClick={() => setRoleOffer('rotation')}
                className={`rounded-lg border py-1 text-[10px] font-black transition ${
                  roleOffer === 'rotation'
                    ? 'border-[#d4af37] bg-[#d4af37]/20 text-[#f3d26b]'
                    : 'border-white/10 bg-black/40 text-slate-300'
                }`}
              >
                {isRtl ? 'مداورة + حوافز' : 'Rotation'}
              </button>
            </div>
          </div>

          {/* 4. Transfer Fee (Manual Input + +/-) */}
          <div className="rounded-xl border border-white/15 bg-[#0a1120]/85 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-300">
                  {isRtl
                    ? `قيمة الانتقال (المطلوب ${effectiveAskPrice.toLocaleString()}):`
                    : `Transfer Fee (Asked ${effectiveAskPrice.toLocaleString()}):`}
                </div>
                <div className="font-display text-sm font-black text-cyan-300 tabular-nums">
                  {feeOffer.toLocaleString()} 💰
                </div>
              </div>
              <ShieldCheck className="h-5 w-5 shrink-0 text-cyan-300" />
            </div>
            {status === 'active' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFeeOffer((v) => Math.max(30_000, v - 10_000))}
                  className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-black text-white hover:bg-white/20"
                >
                  -
                </button>
                <input
                  type="number"
                  min={10000}
                  step={5000}
                  value={feeOffer}
                  onChange={(e) => {
                    const n = Math.max(0, Number(e.target.value) || 0);
                    setFeeOffer(n);
                  }}
                  className="h-7 min-w-0 flex-1 rounded-lg border border-white/15 bg-black/55 px-2 text-center font-display text-xs font-black text-white outline-none focus:border-[#d4af37] tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    setFeeOffer((v) =>
                      Math.min(Math.max(1_500_000, target.askingPrice + 500_000), v + 10_000)
                    )
                  }
                  className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-black text-white hover:bg-white/20"
                >
                  +
                </button>
              </div>
            )}
          </div>

          {/* 5. Release Clause (Manual Input + +/-) */}
          <div className="rounded-xl border border-white/15 bg-[#0a1120]/85 px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-slate-300">
                  {isRtl ? 'الشرط الجزائي:' : 'Release Clause:'}
                </div>
                <div className="font-display text-sm font-black text-[#f3d26b] tabular-nums">
                  {releaseClauseOffer.toLocaleString()} 💰
                </div>
              </div>
              <ShieldCheck className="h-5 w-5 shrink-0 text-slate-200" />
            </div>
            {status === 'active' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setReleaseClauseOffer((v) => Math.max(50_000, v - 25_000))
                  }
                  className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-black text-white hover:bg-white/20"
                >
                  -
                </button>
                <input
                  type="number"
                  min={25000}
                  step={10000}
                  value={releaseClauseOffer}
                  onChange={(e) => {
                    const n = Math.max(0, Number(e.target.value) || 0);
                    setReleaseClauseOffer(n);
                  }}
                  className="h-7 min-w-0 flex-1 rounded-lg border border-white/15 bg-black/55 px-2 text-center font-display text-xs font-black text-white outline-none focus:border-[#d4af37] tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setReleaseClauseOffer((v) => v + 25_000)}
                  className="flex h-7 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-xs font-black text-white hover:bg-white/20"
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Left Panel Bottom Submit / Sign / Walkout Action */}
        <div className="pt-2 space-y-1.5">
          {status === 'active' && (
            <button
              type="button"
              onClick={handleSubmitOffer}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#d4af37] px-3 text-xs font-black text-[#07080b] shadow-lg hover:bg-[#f0cd5e] active:scale-95"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {isRtl ? `تقديم العرض (${turn}/3)` : `Submit Offer (${turn}/3)`}
              </span>
            </button>
          )}

          {status === 'agreed' && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playVictory();
                setStatus('signing');
                setLatestBubble({
                  speaker: 'player',
                  ar: `أوقع العقد الآن على المنصة أمام الجماهير — رسمياً في ${clubName}!`,
                  en: `Signing on the official podium now — officially joining ${clubName}!`,
                });
                if (signTimerRef.current) window.clearTimeout(signTimerRef.current);
                signTimerRef.current = window.setTimeout(() => {
                  onSignPlayer(target, feeOffer);
                }, 2600);
              }}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 text-xs font-black text-[#042412] hover:bg-emerald-300"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{isRtl ? 'توقيع العقد وإتمام الصفقة' : 'Sign Contract'}</span>
            </button>
          )}

          {status === 'signing' && (
            <button
              type="button"
              onClick={() => {
                if (signTimerRef.current) {
                  window.clearTimeout(signTimerRef.current);
                  signTimerRef.current = null;
                }
                onSignPlayer(target, feeOffer);
              }}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#facc15] text-xs font-black text-[#07080b] animate-pulse"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {isRtl ? 'إتمام الانضمام للنادي الآن' : 'Complete Official Signing'}
              </span>
            </button>
          )}

          {status === 'walkout' && (
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-red-600 text-xs font-black text-white"
            >
              <XCircle className="h-4 w-4" />
              <span>{isRtl ? 'فشلت المفاوضات — خروج' : 'Talks Failed — Leave'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* RIGHT 2.5D LIVING ROOM SCENE + BOTTOM DIALOGUE PILL (REF IMAGE 2) */}
      <div className="relative flex-1 overflow-hidden bg-[#060b16]">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Top Left inside Scene: Back / Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 left-3 z-20 flex h-9 items-center gap-1 rounded-xl border border-white/25 bg-[#0b1224]/95 px-2.5 text-xs font-black text-slate-100 shadow-lg hover:bg-white/15"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
          <span>{isRtl ? 'العودة' : 'Back'}</span>
        </button>

        {/* Top Right inside Scene: Compact Player & Club Budget Badge */}
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="pointer-events-none absolute top-3 right-3 z-20 rounded-xl border border-[#d4af37]/50 bg-[#0b1224]/95 px-3 py-1.5 text-end shadow-lg"
        >
          <div className="text-xs font-black text-white">
            {isRtl ? target.nameAr : target.nameEn} · OVR {target.rating}
          </div>
          <div className="flex items-center justify-end gap-2 text-[10px] font-bold text-[#f3d26b] tabular-nums">
            <span>
              {isRtl ? target.clubNameAr : target.clubNameEn} · {target.position}
            </span>
            <span className="text-emerald-300">
              {isRtl
                ? `ميزانيتك: ${budget.toLocaleString()} 💰`
                : `${budget.toLocaleString()} 💰`}
            </span>
          </div>
        </div>

        {/* FLOATING SPEECH BUBBLE DIRECTLY ABOVE ACTIVE SPEAKER'S HEAD */}
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full transition-all duration-300"
          style={{
            left:
              status === 'signing'
                ? '54%'
                : latestBubble.speaker === 'manager'
                ? '26%'
                : latestBubble.speaker === 'agent'
                ? '81%'
                : '65%',
            top: status === 'signing' ? '22%' : '26%',
          }}
        >
          <div
            className={`relative max-w-[230px] rounded-2xl border-2 px-3 py-2 text-center shadow-2xl sm:max-w-[280px] ${
              status === 'walkout'
                ? 'border-red-400 bg-[#1a0b12]/98 text-red-100'
                : 'border-[#facc15]/85 bg-[#0c162e]/98 text-white'
            }`}
          >
            <div className="mb-0.5 text-[9px] font-black text-[#facc15]">
              {latestBubble.speaker === 'agent'
                ? isRtl
                  ? 'وكيل اللاعب'
                  : 'Agent'
                : latestBubble.speaker === 'manager'
                ? isRtl
                  ? 'المدير الفني'
                  : 'Manager'
                : isRtl
                ? target.nameAr
                : target.nameEn}
            </div>
            <div className="text-[11px] font-extrabold leading-snug sm:text-xs">
              {isRtl ? latestBubble.ar : latestBubble.en}
            </div>
            <span className="absolute -bottom-2 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-[#facc15]/85 bg-[#0c162e]" />
          </div>
        </div>

        {/* Bottom Chat Input Bar */}
        {status === 'active' && (
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="absolute inset-x-4 bottom-2.5 z-20 mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border border-[#d4af37]/45 bg-[#0b1224]/96 px-2.5 py-1.5 shadow-xl"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendChat();
              }}
              placeholder={
                isRtl
                  ? 'تحدث مع اللاعب والوكيل حول الراتب والمشروع...'
                  : 'Reply to player & agent about wages or role...'
              }
              className="h-8 flex-1 rounded-lg border border-white/15 bg-black/55 px-3 text-xs font-bold text-white outline-none focus:border-[#d4af37]"
            />
            <button
              type="button"
              onClick={handleSendChat}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d4af37] text-[#07080b] hover:bg-[#f0cd5e] active:scale-95"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
