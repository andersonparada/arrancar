import type { ComputoDeFiniquito } from '../finiquito/tipos.js';
import type { AvisoDeRecibo } from '../salida.js';

/** Los avisos que dicen que a la cifra le puede faltar algo: aprobar pide un motivo por la planilla (PL-20c). */
export const AVISOS_DE_DATOS_INCOMPLETOS = {
  sin_prueba_del_periodo: 'No hay recibos ni saldo inicial de este período: confirme que no se le pagó por fuera',
  falta_ordinario_del_saldo:
    'Falta lo que se le pagó de salario en parte del período: no hay recibos aquí ni saldo inicial que lo diga',
  ordinaria_sin_aprobar: 'Le falta una planilla ordinaria aprobada de parte del período',
  dias_suspendidos_sin_declarar: 'Nadie ha declarado sus días suspendidos del período',
} as const;

export const esAvisoDeDatosIncompletos = ({ codigo }: Pick<AvisoDeRecibo, 'codigo'>): boolean =>
  Object.hasOwn(AVISOS_DE_DATOS_INCOMPLETOS, codigo);

/** Lo que de una persona decide qué se le avisa. */
export interface HechosDeLaPersona {
  computo: ComputoDeFiniquito;
  /** La parte del período de la que no hay recibos ni saldo inicial; `null` si no falta ninguna. */
  parteSinPagos: { desde: string; hasta: string } | null;
  /** Hay recibos del período o el saldo inicial lo declara. */
  hayPruebaDelPeriodo: boolean;
  ordinariaSinAprobar: boolean;
  permisoSinGoce: boolean;
  fechaDePago: string;
}

/** ¿La base sale de lo pagado y le falta una parte del período? */
const faltaElOrdinarioDelSaldo = ({ computo, parteSinPagos }: HechosDeLaPersona): boolean =>
  computo.metodo !== 'salario_vigente' && parteSinPagos !== null;

/** El último día que manda la ley para pagar el Bono 14 del período (Decreto 42-92, art. 3). */
const plazoDelBono14 = (periodo: string): string => `${Number(periodo.slice(0, 4)) + 1}-07-15`;

/**
 * Con sueldo fijo la cifra no depende de los recibos, pero sin los del comienzo no se sabe si ya se pagó algo por fuera:
 * se avisa sin pedir motivo.
 */
const faltanRecibosDelComienzo = (hechos: HechosDeLaPersona): boolean =>
  hechos.computo.metodo === 'salario_vigente' && hechos.hayPruebaDelPeriodo && hechos.parteSinPagos !== null;

const DETALLES = {
  ...AVISOS_DE_DATOS_INCOMPLETOS,
  recibos_no_cubren_el_comienzo:
    'Aquí no está lo pagado desde el comienzo del período: confirme que no se le pagó este Bono 14 por fuera',
  calculado_con_datos_disponibles: 'Calculado con los datos disponibles: lo que falte se paga en un complemento',
  permiso_sin_goce_en_el_periodo: 'Tiene permiso sin goce de sueldo en el período: revise la cifra',
  pago_atrasado: 'El plazo de la ley (15 de julio) ya pasó (Decreto 42-92, art. 3)',
};

const aviso = (codigo: keyof typeof DETALLES): AvisoDeRecibo => ({ codigo, detalle: DETALLES[codigo] ?? null });

/** Lo que conviene mirar antes de aprobar y no pide motivo. */
function porRevisar(hechos: HechosDeLaPersona): AvisoDeRecibo[] {
  const { computo, permisoSinGoce, fechaDePago } = hechos;
  return [
    ...(faltanRecibosDelComienzo(hechos) ? [aviso('recibos_no_cubren_el_comienzo')] : []),
    ...(permisoSinGoce ? [aviso('permiso_sin_goce_en_el_periodo')] : []),
    ...(fechaDePago > plazoDelBono14(computo.periodoDePrestacion!) ? [aviso('pago_atrasado')] : []),
  ];
}

/** El aviso de lo que falta dice en su detalle de qué fecha a qué fecha: `AAAA-MM-DD/AAAA-MM-DD`. */
const avisoDeLoQueFalta = ({ parteSinPagos }: HechosDeLaPersona): AvisoDeRecibo => ({
  codigo: 'falta_ordinario_del_saldo',
  detalle: `${parteSinPagos!.desde}/${parteSinPagos!.hasta}`,
});

/** Los avisos de la persona en la planilla de una prestación anual; ninguno la deja fuera. */
export function avisosDeLaPrestacionAnual(hechos: HechosDeLaPersona): AvisoDeRecibo[] {
  const { computo } = hechos;
  const incompletos = [
    ...(hechos.hayPruebaDelPeriodo ? [] : [aviso('sin_prueba_del_periodo')]),
    ...(faltaElOrdinarioDelSaldo(hechos) ? [avisoDeLoQueFalta(hechos)] : []),
    ...(hechos.ordinariaSinAprobar ? [aviso('ordinaria_sin_aprobar')] : []),
    ...(computo.parametros['diasSuspendidosSinDeclarar'] ? [aviso('dias_suspendidos_sin_declarar')] : []),
  ];
  return [
    ...incompletos,
    ...(incompletos.length > 0 ? [aviso('calculado_con_datos_disponibles')] : []),
    ...porRevisar(hechos),
  ];
}
