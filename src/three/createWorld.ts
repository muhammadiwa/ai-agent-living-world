import type { EngineApi, UiBridge, WorldContext } from '../types';
import { initEngine } from './engine';
import { initTimeMode } from './timeMode';
import { initMerge } from './merge';
import { initLoop } from './loop';
import { buildIsland } from '../world/island';
import { buildBuilding } from '../world/building';
import { buildPlaza } from '../world/plaza';
import { buildCafe } from '../world/cafe';
import { buildFutsal } from '../world/futsal';
import { buildRoad } from '../world/road';
import { buildParking } from '../world/parking';
import { buildGarden } from '../world/garden';
import { buildInterior } from '../world/interior';
import { buildUpperFloors } from '../world/upperFloors';
import { initTraffic } from '../traffic/vehicles';
import { initPassengers } from '../traffic/passengers';
import { buildAgents } from '../agents/agents';
import { initOutdoor } from '../agents/outdoor';
import { buildPipelineBoard } from '../agents/pipelineBoard';
import { initAgentStatus } from '../agents/status';
import { buildLift } from '../lift/lift';
import { initJourney } from '../lift/journey';
import { initCamera } from '../camera/camera';

/**
 * Rakit dunia: urutan modul sama dengan urutan kode lama di main.js.
 * React hanya HUD; seluruh simulasi Three imperatif di modul-modul ini.
 */
export function createWorld(
  canvas: HTMLCanvasElement,
  ui: UiBridge,
  registerCtx: (ctx: WorldContext) => void,
): EngineApi {
  const ctx = { canvas, ui } as WorldContext;
  registerCtx(ctx);

  initEngine(ctx);
  buildIsland(ctx);
  buildBuilding(ctx);
  buildPlaza(ctx);
  buildCafe(ctx);
  buildFutsal(ctx);
  buildRoad(ctx);
  initTraffic(ctx);
  initPassengers(ctx);
  buildParking(ctx);
  buildGarden(ctx);
  initTimeMode(ctx);
  buildInterior(ctx);
  buildAgents(ctx);
  initOutdoor(ctx);
  buildUpperFloors(ctx);
  buildLift(ctx);
  buildPipelineBoard(ctx);
  initCamera(ctx);
  initJourney(ctx);
  initAgentStatus(ctx);
  initMerge(ctx);
  initLoop(ctx);

  ui.refreshAgents();
  ctx.startLoop();

  return {
    setView: (view) => ctx.setView(view),
    focusAgent: (key) => ctx.focusAgent(key),
    demoStatus: () => ctx.demoStatus(),
    resetStatus: () => ctx.resetStatus(),
    setQuality: (value) => ctx.setQuality(value),
    setTimeMode: (mode) => ctx.setTimeMode(mode),
    setAgentStatus: (key, status, task, note) =>
      ctx.setAgentStatus(key, status, task, note),
  };
}
