import { mediaApi } from "../api";
import type { PlayerSession } from "../types";
import { castTargetSignal, playerSessionSignal, pushToast, sessionSignal } from "./store";

export async function launchPlayback(req: PlayerSession): Promise<void> {
  const session = sessionSignal.value;
  const target = castTargetSignal.value;

  if (session && target) {
    try {
      await mediaApi.castPlayItem(session, target.id, req.item.id, req.startPositionSec || 0);
      castTargetSignal.value = {
        ...target,
        nowPlayingTitle: req.item.seriesName
          ? `${req.item.seriesName} · ${req.item.name}`
          : req.item.name,
        isPaused: false
      };
      pushToast(`Enviando "${req.item.name}" a ${target.deviceName}`);
      return;
    } catch {
      pushToast(`No se pudo enviar a ${target.deviceName}; reproduciendo aquí`);
      castTargetSignal.value = null;
    }
  }

  playerSessionSignal.value = req;
}
