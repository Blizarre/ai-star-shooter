import { useEffect, useRef } from 'react';
import { getArtAssets } from '../game/artAssets';
import { STAGES, WEAPON_LIST } from '../game/constants';
import { getNextStageInfo, getShopItemCost } from '../game/rules';
import { getSpriteAtlas } from '../game/sprites';
import type { HudSnapshot, ShopItemId, UpgradeState } from '../game/types';
import {
  EmpBombIcon,
  HullCoreIcon,
  ScrapGearIcon,
  ShieldSocketIcon,
  WeaponGlyph,
} from './Icons';

interface ScrapHangarProps {
  hud: HudSnapshot;
  upgrades: UpgradeState;
  onBuy: (item: ShopItemId) => void;
  onLaunchNext: () => void;
}

export function ScrapHangar({ hud, upgrades, onBuy, onLaunchNext }: ScrapHangarProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const { nextStage, nextLoop } = getNextStageInfo(hud.stageNumber, hud.loop);
  const nextStageCfg = STAGES[nextStage - 1];

  // Live animated docked STAR-X 7 holographic hangar preview
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const atlas = getSpriteAtlas();
    let raf = 0;
    let t = 0;

    const draw = () => {
      t += 0.03;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#070E24';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Hangar floor pixel blueprint grid
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      const cx = canvas.width / 2;
      const cy = canvas.height / 2 + 4;

      // Glowing holographic maintenance pad
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 32, 74, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
      ctx.fill();

      // Aegis shield preview rings
      for (let s = 0; s < upgrades.shieldTier; s++) {
        ctx.strokeStyle = s === 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(125, 211, 252, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 46 + s * 6 + Math.sin(t * 2 + s) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Docked STAR-X 7 starfighter (high-detail preloaded hero sprite matching active weapon)
      const bob = Math.sin(t * 2.2) * 3;
      const heroFrames = getArtAssets().heroByWeapon?.[hud.activeWeapon];
      if (heroFrames) {
        const ship = heroFrames.center;
        const sw = ship.width * 2;
        const sh = ship.height * 2;
        ctx.drawImage(ship, Math.floor(cx - sw / 2), Math.floor(cy - sh / 2 + bob), sw, sh);
      }

      // Wingman drones orbiting dock if purchased!
      for (let w = 0; w < upgrades.wingmen; w++) {
        const side = w === 0 ? -1 : 1;
        const wx = cx + side * 66;
        const wy = cy + 6 + Math.sin(t * 3 + w * Math.PI) * 4;
        const pod = atlas.wingman;
        ctx.drawImage(pod, Math.floor(wx - pod.width), Math.floor(wy - pod.height), pod.width * 2, pod.height * 2);
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [hud.activeWeapon, upgrades.shieldTier, upgrades.wingmen]);

  const supportCards: Array<{
    id: ShopItemId;
    name: string;
    detail: string;
    tierLabel: string;
    accent: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'wingmen',
      name: 'Wingman Pods',
      detail: 'Flanking drones mirror fire & block 1 hit',
      tierLabel: `${upgrades.wingmen}/2`,
      accent: 'border-cyan-400/70',
      icon: <span className="font-pixel text-xs text-cyan-300">POD</span>,
    },
    {
      id: 'shield',
      name: 'Aegis Shield',
      detail: 'Adds +1 rechargeable shield layer',
      tierLabel: `LV ${upgrades.shieldTier}/4`,
      accent: 'border-sky-400/70',
      icon: <ShieldSocketIcon filled className="w-5 h-5" />,
    },
    {
      id: 'magnet',
      name: 'Scrap Magnet',
      detail: 'Wider pull radius for gears & pickups',
      tierLabel: `LV ${upgrades.magnetTier}/3`,
      accent: 'border-fuchsia-400/70',
      icon: <ScrapGearIcon className="w-5 h-5" />,
    },
    {
      id: 'empRefill',
      name: 'EMP Nova Bomb',
      detail: 'Clears all bullets into score & scrap',
      tierLabel: `${upgrades.empBombs}/${upgrades.maxEmpBombs}`,
      accent: 'border-cyan-500/60',
      icon: <EmpBombIcon filled className="w-5 h-5" />,
    },
    {
      id: 'hullPatch',
      name: 'Hull Repair',
      detail: 'Restores +1 ship hull armor core',
      tierLabel: `${upgrades.hull}/${upgrades.maxHull}`,
      accent: 'border-rose-400/70',
      icon: <HullCoreIcon filled className="w-5 h-5" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#040816]/94 p-3 sm:p-6 overflow-y-auto">
      <div
        data-gamepad-menu="shop"
        className="w-full max-w-5xl bg-[#091129] border-2 border-cyan-400/80 shadow-[0_18px_50px_rgba(0,0,0,0.85)] flex flex-col max-h-[94vh]"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0D1838] border-b-2 border-cyan-500/50">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-white tracking-wide">
              SCRAP HANGAR
            </h2>
            <p className="text-xs sm:text-sm text-cyan-200 font-semibold mt-0.5">
              Stage {hud.stageNumber} Cleared · Next: Stage {nextStage} — {nextStageCfg.name}
              {nextLoop > 1 ? ` (Loop ${nextLoop})` : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 bg-[#070E22] border-2 border-amber-400 px-3.5 py-2">
            <ScrapGearIcon className="w-5 h-5" />
            <span className="font-pixel text-xs sm:text-sm text-amber-300" data-testid="shop-scrap">
              {hud.scrap}G
            </span>
          </div>
        </div>

        {/* Main 2-Column Hangar Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 overflow-y-auto">
          {/* Left Column: Docked Starfighter & Stage Clear Bonuses */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="bg-[#070E24] border-2 border-cyan-500/50 p-3 flex flex-col items-center">
              <canvas
                ref={previewCanvasRef}
                width={240}
                height={180}
                className="w-full max-w-[260px] h-auto pixelated border border-cyan-900"
              />
              <div className="w-full mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs font-semibold">
                <span className="font-pixel text-[10px] text-white">STAR-X 7</span>
                <span className="text-cyan-300">
                  HULL {upgrades.hull}/{upgrades.maxHull} · SHD {upgrades.shieldTier}
                </span>
              </div>
            </div>

            {hud.lastClearBonus && (
              <div className="bg-[#0B1533] border-2 border-amber-500/45 p-3.5 space-y-1.5 text-xs">
                <div className="font-pixel text-[10px] text-amber-300 mb-2">STAGE CLEAR BONUS</div>
                <div className="flex justify-between text-slate-300">
                  <span>Scrap Harvest Bonus</span>
                  <span className="font-pixel text-[10px] text-white">
                    +{hud.lastClearBonus.scrapBonus.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Untouched Hull Bonus</span>
                  <span className="font-pixel text-[10px] text-emerald-300">
                    +{hud.lastClearBonus.untouchedBonus.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Part Demolition ({hud.lastClearBonus.partsDestroyed})</span>
                  <span className="font-pixel text-[10px] text-cyan-300">
                    +{hud.lastClearBonus.demolitionBonus.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-700 font-bold text-amber-300">
                  <span>Total Score Bonus</span>
                  <span className="font-pixel text-[11px]">
                    +{hud.lastClearBonus.totalBonus.toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              data-next-stage="true"
              onClick={onLaunchNext}
              className="mt-auto w-full py-3.5 px-4 bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-[#090D1C] font-pixel text-xs sm:text-sm border-2 border-amber-200 shadow-[0_4px_0_#92400E] cursor-pointer whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-cyan-300"
            >
              LAUNCH STAGE {nextStage}
            </button>
          </div>

          {/* Right Column: Primary Weapons + Ship Support Upgrades */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div>
              <h3 className="font-pixel text-[10px] text-cyan-300 mb-2">PRIMARY WEAPON PATHS</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {WEAPON_LIST.map((w) => {
                  const lv = upgrades.weapons[w.id];
                  const cost = getShopItemCost(w.id, upgrades);
                  const canAfford = cost !== null && hud.scrap >= cost;
                  const isMax = cost === null;

                  return (
                    <div
                      key={w.id}
                      className="bg-[#0D1736] border-2 border-slate-700 hover:border-cyan-400/70 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-9 h-9 bg-[#070E22] border border-slate-700 flex items-center justify-center shrink-0">
                            <WeaponGlyph weapon={w.id} className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-pixel text-[10px] text-white">{w.name}</div>
                            <div className="text-xs text-slate-300 mt-0.5">{w.role}</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        {/* Level 1-4 Pips */}
                        <div className="flex items-center gap-1" aria-label={`Level ${lv} of 4`}>
                          {[1, 2, 3, 4].map((step) => (
                            <span
                              key={step}
                              className={`w-4 h-2.5 border ${
                                step <= lv
                                  ? 'bg-amber-400 border-amber-200'
                                  : 'bg-[#070B18] border-slate-700'
                              }`}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford || isMax}
                          onClick={() => onBuy(w.id)}
                          className={`px-3 py-1.5 font-pixel text-[9px] border-2 flex items-center gap-1.5 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-amber-300 ${
                            isMax
                              ? 'bg-slate-800 border-slate-700 text-emerald-300 cursor-default'
                              : canAfford
                                ? 'bg-cyan-400 hover:bg-cyan-300 text-[#060917] border-cyan-200 cursor-pointer'
                                : 'bg-[#080E20] border-slate-700 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? (
                            'MAXED'
                          ) : (
                            <>
                              <span>{lv === 0 ? 'UNLOCK' : 'UPGRADE'}</span>
                              <span>{cost}G</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="font-pixel text-[10px] text-amber-300 mb-2">
                SHIP SUPPORT & RESUPPLY
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {supportCards.map((item) => {
                  const cost = getShopItemCost(item.id, upgrades);
                  const canAfford = cost !== null && hud.scrap >= cost;
                  const isMax = cost === null;

                  return (
                    <div
                      key={item.id}
                      className={`bg-[#0D1736] border-2 ${item.accent} p-3 flex flex-col justify-between gap-2`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {item.icon}
                          <span className="font-pixel text-[9px] text-white">{item.name}</span>
                        </div>
                        <span className="font-pixel text-[8px] text-cyan-300">
                          {item.tierLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-snug">{item.detail}</p>
                      <button
                        type="button"
                        disabled={!canAfford || isMax}
                        onClick={() => onBuy(item.id)}
                        className={`w-full py-1.5 px-2 font-pixel text-[9px] border-2 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-cyan-300 ${
                          isMax
                            ? 'bg-slate-800 border-slate-700 text-emerald-300 cursor-default'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-[#090D1C] border-amber-200 cursor-pointer'
                              : 'bg-[#080E20] border-slate-700 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'FULL' : `BUY · ${cost}G`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
