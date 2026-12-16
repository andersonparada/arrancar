import {
  EmbargoFijadoSobreElTope,
  IntervinienteNoPuedeAprobar,
  MotivoBajoMinimoRequerido,
  MotivoSinDocumentoRequerido,
} from './errores-de-planilla.js';
import { motivoValido } from './motivos-de-planilla.js';

/** Las reglas de la empresa para aprobar (`planilla.aprobacion.*`, §10.4): cada una se configura. */
export interface PoliticaDeAprobacion {
  /** P-6: quien calculó o intervino puede aprobar (queda marcado en la planilla). */
  mismaPersona: boolean;
  /** Pedir un motivo cuando hay recibos bajo el salario mínimo. */
  exigirMotivoBajoMinimo: boolean;
  /** Pedir un motivo cuando alguien pasó los días permitidos sin DPI (P-15). */
  exigirMotivoSinDocumento: boolean;
}

/** Quién aprueba, quién calculó y quiénes intervinieron (S1), con los motivos que escribió. */
export interface SolicitudDeAprobacion {
  aprobadorId: string;
  calculadaPor: string | null;
  intervinientes: ReadonlySet<string>;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
}

/** Lo que los recibos de la planilla piden revisar antes de aprobar. */
export interface HallazgosDeLosRecibos {
  hayRecibosBajoElMinimo: boolean;
  haySinDocumentoExcedido: boolean;
  /** Algún embargo fijado a mano pasa del tope de la ley: no se puede aprobar hasta corregirlo. */
  hayEmbargosFijadosSobreElTope: boolean;
}

/** Lo que se guarda en la planilla al aprobarla. */
export interface DecisionDeAprobacion {
  aprobadaPorLaMismaPersona: boolean;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
}

/** El motivo escrito si hace falta y se pide; si no hace falta, no se guarda. */
function motivoSiHaceFalta(
  { hace, exige, escrito }: { hace: boolean; exige: boolean; escrito: string | null },
  error: () => Error,
): string | null {
  if (!hace) return null;
  const valido = motivoValido(escrito);
  if (valido === null && exige) throw error();
  return valido;
}

/**
 * Decide si la planilla se puede aprobar (§3.7): quien aprueba no puede ser quien la calculó ni un interviniente, salvo que
 * la empresa lo permita (y entonces queda marcado); con recibos bajo el mínimo o con días sin DPI pasados del plazo, pide un
 * motivo escrito si la empresa lo exige.
 * @throws IntervinienteNoPuedeAprobar, EmbargoFijadoSobreElTope, MotivoBajoMinimoRequerido o MotivoSinDocumentoRequerido.
 */
export function decidirAprobacion(
  solicitud: SolicitudDeAprobacion,
  hallazgos: HallazgosDeLosRecibos,
  politica: PoliticaDeAprobacion,
): DecisionDeAprobacion {
  const { aprobadorId, calculadaPor, intervinientes } = solicitud;
  if (hallazgos.hayEmbargosFijadosSobreElTope) throw new EmbargoFijadoSobreElTope();
  const esMismaPersona = aprobadorId === calculadaPor || intervinientes.has(aprobadorId);
  if (esMismaPersona && !politica.mismaPersona) throw new IntervinienteNoPuedeAprobar();
  const { motivoBajoMinimo, motivoSinDocumento } = motivosDe(solicitud, hallazgos, politica);
  return { aprobadaPorLaMismaPersona: esMismaPersona, motivoBajoMinimo, motivoSinDocumento };
}

/** Los motivos escritos que la planilla necesita, según sus hallazgos y lo que la empresa exige. */
function motivosDe(solicitud: SolicitudDeAprobacion, hallazgos: HallazgosDeLosRecibos, politica: PoliticaDeAprobacion) {
  return {
    motivoBajoMinimo: motivoSiHaceFalta(
      {
        hace: hallazgos.hayRecibosBajoElMinimo,
        exige: politica.exigirMotivoBajoMinimo,
        escrito: solicitud.motivoBajoMinimo,
      },
      () => new MotivoBajoMinimoRequerido(),
    ),
    motivoSinDocumento: motivoSiHaceFalta(
      {
        hace: hallazgos.haySinDocumentoExcedido,
        exige: politica.exigirMotivoSinDocumento,
        escrito: solicitud.motivoSinDocumento,
      },
      () => new MotivoSinDocumentoRequerido(),
    ),
  };
}
