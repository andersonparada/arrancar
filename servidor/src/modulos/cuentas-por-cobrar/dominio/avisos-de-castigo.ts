import type { ClaseDelCargo } from './castigo.js';

/** Lo que se sabe de la venta y de la empresa para advertir qué efecto fiscal tiene. */
export interface DatosDelAviso {
  clase: ClaseDelCargo;
  /** La empresa está inscrita en el IVA. */
  inscrita: boolean;
  /** El régimen de ISR copiado en el castigo. */
  regimenIsr: string;
}

const DE_CONTROL = {
  inscrita: 'No lo trate como deducible mientras la venta no esté documentada y declarada; consulte a su contador.',
  noInscrita: 'Solo control.',
};

const deControl = ({ inscrita }: DatosDelAviso): string[] => [DE_CONTROL[inscrita ? 'inscrita' : 'noInscrita']];

/** Los avisos del castigo según la clase del cargo (§24.8-G). Solo advierten: nunca impiden castigar. */
export function avisosDelCastigo(datos: DatosDelAviso): string[] {
  if (datos.clase === 'control') return deControl(datos);
  const efecto =
    datos.regimenIsr === 'utilidades'
      ? 'Puede ser deducible del ISR (art. 21) si es del giro habitual, hubo gestión de cobro o un procedimiento judicial iniciado antes de la prescripción (dos años para el comerciante) y el método no cambió sin autorización de la SAT.'
      : 'No tiene efecto fiscal en su régimen.';
  return ['El IVA de esta factura no se recupera; el castigo no toca el Libro de ventas.', efecto];
}

/** Los avisos de una recuperación: es renta gravada solo si el castigo se pudo deducir. No genera débito de IVA. */
export function avisosDeLaRecuperacion(datos: DatosDelAviso): string[] {
  if (datos.clase === 'control') return deControl(datos);
  return datos.regimenIsr === 'utilidades'
    ? ['Lo recuperado es renta gravada del ISR de este período (art. 21).']
    : ['No tiene efecto fiscal en su régimen.'];
}
