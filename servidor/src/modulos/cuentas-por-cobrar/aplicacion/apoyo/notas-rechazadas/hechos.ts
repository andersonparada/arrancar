import type { HechosDeNotaRechazada } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { NotaRechazadaGuardada } from '../../puertos/puertos-de-notas-rechazadas.js';

export const hechosDe = (nota: NotaRechazadaGuardada): HechosDeNotaRechazada => ({
  origen: nota.origen,
  tipoDte: nota.tipoDte,
  decision: nota.decision,
  sinRebajar: nota.sinRebajarEn !== null,
  enTramite: nota.nuevaSolicitudId !== null && nota.nuevaCertificacionId === null,
  reemplazada: nota.nuevaCertificacionId !== null,
});
