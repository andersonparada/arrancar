/** El cruce de lo certificado con lo que la SAT dice haber recibido (§8.6). Nada se da por aceptado sin verlo allí. */
import type { DteVistoPorLaSat } from '../../../core/contratos/facturacion-fel-aceptacion.contratos.js';

export interface PorConfirmar {
  solicitudId: string;
  autorizacion: string;
  serie: string;
  numero: string;
  emitidoEn: Date;
}

export interface PorRevisarConLaSat {
  solicitudId: string;
  /** «serie-número». */
  documento: string;
  motivo: string;
}

export interface Cruce {
  aceptadas: PorConfirmar[];
  porRevisar: PorRevisarConLaSat[];
}

const DIA_EN_MS = 86_400_000;

/** La serie se transcribe a mano en la bandeja: las mayúsculas no la distinguen. */
const mismaNumeracion = (vista: DteVistoPorLaSat, una: PorConfirmar): boolean =>
  vista.serie.toUpperCase() === una.serie.toUpperCase() && vista.numero === una.numero;

function motivoDeRevision(
  una: PorConfirmar,
  vista: DteVistoPorLaSat | undefined,
  { ahora, dias }: { ahora: Date; dias: number },
): string | null {
  if (!vista) {
    const pasados = (ahora.getTime() - una.emitidoEn.getTime()) / DIA_EN_MS;
    return pasados > dias ? `No aparece en la bandeja de la SAT y ya pasaron más de ${dias} días.` : null;
  }
  if (vista.estado === 'anulado') return 'La SAT la tiene anulada.';
  if (!mismaNumeracion(vista, una)) return 'La SAT la tiene con otra serie o número.';
  return null;
}

/** Aceptada es la que está en la SAT, vigente y con la misma serie y número; lo demás que urja, a revisar. */
export function cruzarConLaSat(
  porConfirmar: readonly PorConfirmar[],
  vistas: readonly DteVistoPorLaSat[],
  momento: { ahora: Date; dias: number },
): Cruce {
  const porAutorizacion = new Map(vistas.map((vista) => [vista.autorizacion.toLowerCase(), vista]));
  const cruce: Cruce = { aceptadas: [], porRevisar: [] };
  for (const una of porConfirmar) {
    const vista = porAutorizacion.get(una.autorizacion.toLowerCase());
    const motivo = motivoDeRevision(una, vista, momento);
    if (motivo) {
      cruce.porRevisar.push({ solicitudId: una.solicitudId, documento: `${una.serie}-${una.numero}`, motivo });
    } else if (vista) cruce.aceptadas.push(una);
  }
  return cruce;
}
