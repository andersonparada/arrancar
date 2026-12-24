import type { DatosDelOficio } from './datos-de-orden.js';

/** Las columnas de `ordenes_de_embargo` que se escriben del oficio, por el nombre del dato. */
export const COLUMNAS_DE_LA_ORDEN = {
  oficioNumero: 'oficio_numero',
  oficioSinNumero: 'oficio_sin_numero',
  oficioFecha: 'oficio_fecha',
  recibidaPor: 'recibida_por',
  recibidaALas: 'recibida_a_las',
  origenDeLaHora: 'origen_de_la_hora',
  entregaOrdenada: 'entrega_ordenada',
  receptorOrdenado: 'receptor_ordenado',
  cuentaDeEntrega: 'cuenta_de_entrega',
  queTraeElOficio: 'que_trae_el_oficio',
  inicioSegunElOficio: 'inicio_segun_el_oficio',
  rigeDesde: 'rige_desde',
  traeAtrasos: 'trae_atrasos',
  montoDeAtrasos: 'monto_de_atrasos',
  alcanzaLoRetenido: 'alcanza_lo_retenido',
} as const satisfies Record<keyof DatosDelOficio, string>;

type Campo = keyof typeof COLUMNAS_DE_LA_ORDEN;

const CAMPOS = Object.keys(COLUMNAS_DE_LA_ORDEN) as Campo[];

/** Lo que la orden tiene guardado, con los nombres de la base; una orden que no existe no tiene nada. */
export const columnasDeLaOrden = (orden: Partial<DatosDelOficio> | null): Record<string, unknown> =>
  Object.fromEntries(CAMPOS.map((campo) => [COLUMNAS_DE_LA_ORDEN[campo], orden?.[campo] ?? null]));

/**
 * El nombre que la base pone en «al beneficiario». Mientras la entrega no cambie, queda el que ya estaba guardado.
 */
export function receptorEsperado(
  oficio: Pick<DatosDelOficio, 'entregaOrdenada' | 'receptorOrdenado'>,
  guardada: Pick<DatosDelOficio, 'entregaOrdenada' | 'receptorOrdenado'> | null,
  beneficiario: string | null,
): string | null {
  if (oficio.entregaOrdenada !== 'al_beneficiario') return oficio.receptorOrdenado;
  return guardada?.entregaOrdenada === 'al_beneficiario' ? guardada.receptorOrdenado : beneficiario;
}

/** El oficio con los datos de las columnas retenidas como estaban: lo demás se guarda ya. */
export function oficioSinLoRetenido(
  oficio: DatosDelOficio,
  guardada: Partial<DatosDelOficio> | null,
  retenidas: ReadonlySet<string>,
): DatosDelOficio {
  const antes = CAMPOS.filter((campo) => retenidas.has(COLUMNAS_DE_LA_ORDEN[campo])).map((campo) => [
    campo,
    guardada?.[campo] ?? null,
  ]);
  return { ...oficio, ...(Object.fromEntries(antes) as Partial<DatosDelOficio>) };
}
