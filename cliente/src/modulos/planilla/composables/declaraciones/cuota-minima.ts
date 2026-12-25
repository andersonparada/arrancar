import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { Declaracion, MotivoDeRevision, PersonaDeLaCuotaMinima } from '../../servicios/declaraciones.tipos';

const centavos = (texto: string | null): number => aCentavos(texto ?? '0') ?? 0;

/** Lo que el sistema espera que diga la boleta, sin recargos: las cuotas y el ajuste estimado. */
export function boletaEstimada(declaracion: Pick<Declaracion, 'total' | 'ajusteEstimado'>): string | null {
  if (declaracion.total === null) return null;
  return centavosATexto(centavos(declaracion.total) + centavos(declaracion.ajusteEstimado));
}

/** Si lo escrito no coincide con lo esperado y habrá que decir por qué (el servidor acepta el redondeo). */
export function difiereDelEstimado(
  declaracion: Pick<Declaracion, 'total' | 'ajusteEstimado'>,
  escrito: { totalDeLaBoleta: string; recargos: string },
): boolean {
  const esperada = boletaEstimada(declaracion);
  const total = aCentavos(escrito.totalDeLaBoleta);
  if (esperada === null || total === null) return false;
  return total - centavos(escrito.recargos.trim() || null) !== centavos(esperada);
}

/** La cifra de la boleta presentada con los recargos que de verdad se cobraron. */
export function montoAPagar(
  declaracion: Pick<Declaracion, 'total' | 'totalDeLaBoleta' | 'recargos'>,
  recargos: string,
): string | null {
  if (declaracion.totalDeLaBoleta === null) return declaracion.total;
  const sinRecargos = centavos(declaracion.totalDeLaBoleta) - centavos(declaracion.recargos);
  return centavosATexto(sinRecargos + centavos(recargos.trim() || null));
}

const TEXTOS_DE_REVISION: Record<MotivoDeRevision, string> = {
  sin_pago_en_el_mes: 'No tiene pagos en el mes: consulte al IGSS qué reportar.',
  sin_circunscripcion: 'Falta el departamento de su lugar de trabajo: no se estimó.',
  varias_condiciones: 'Cambió de trabajo, lugar o grupo en el mes: revise.',
  suspension_en_el_mes: 'Tuvo suspensión del IGSS en el mes: el estimado puede salir más alto de lo debido. Revise.',
};

export const textosDeRevision = (persona: Pick<PersonaDeLaCuotaMinima, 'revisar'>): string[] =>
  persona.revisar.map((motivo) => TEXTOS_DE_REVISION[motivo]);

/** Solo las personas con ajuste o con algo que revisar. */
export const personasQueImportan = (personas: readonly PersonaDeLaCuotaMinima[]): PersonaDeLaCuotaMinima[] =>
  personas.filter((persona) => Number(persona.ajuste ?? '0') > 0 || persona.revisar.length > 0);

/** Lo que se le recuerda a la finca cuando hay ajuste: no rotar altas y bajas para bajar la cuota. */
export const AVISO_DEL_EVENTUAL =
  'No dé de baja y alta cada semana para bajar la cuota. Si el trabajo es de temporada, hágalo con contrato de plazo u obra y con sus fechas reales.';
