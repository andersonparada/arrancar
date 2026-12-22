import {
  fechaDeOcurrencia,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PlanDeHecho,
  type ReglaDeHecho,
} from './plan-de-hecho.js';

/** Los módulos cuyos documentos pueden nacer de otro módulo (`modulo_de_origen`): Inventarios y Activos fijos. */
const MODULOS_CON_DOCUMENTOS_DE_ORIGEN = ['inventarios', 'activos-fijos'] as const;

/**
 * Lo que Inventarios asienta aunque lo haya ordenado otro módulo: el costo de una venta y su devolución, la anulación
 * (que solo deshace lo que Inventarios hubiera asentado) y los recálculos, que se filtran renglón por renglón.
 */
const ASIENTOS_PROPIOS_DE_INVENTARIOS = [
  'inventarios.salida_por_venta',
  'inventarios.devolucion_de_venta',
  'inventarios.documento_anulado',
  'inventarios.costo_recalculado',
];

/** Si el evento es de un módulo que puede tener documentos con origen en otro. */
export function esDeUnModuloConOrigen(nombreDelEvento: string): boolean {
  if (ASIENTOS_PROPIOS_DE_INVENTARIOS.includes(nombreDelEvento)) return false;
  return MODULOS_CON_DOCUMENTOS_DE_ORIGEN.some((modulo) => nombreDelEvento.startsWith(`${modulo}.`));
}

/** Si el evento trae `moduloDeOrigen`: lo creó otro módulo (Cultivos, Ganadería…) y es ese módulo quien lo contabiliza. */
export function traeModuloDeOrigen(datos: object): boolean {
  const { moduloDeOrigen } = datos as { moduloDeOrigen?: unknown };
  return typeof moduloDeOrigen === 'string' && moduloDeOrigen.trim().length > 0;
}

/**
 * Un documento con origen no se contabiliza desde el evento de su módulo (Inventarios, Activos fijos) sino desde el del
 * origen, que trae los renglones con su tipo de inventario y su costo (`docs/modulos/diseno-cultivos.md` §4.1). Lo
 * mismo vale para su anulación y sus recálculos. Decorador (patrón Decorator): deja el hecho como «sin partida»,
 * y los documentos sin origen siguen con la regla de siempre.
 */
export class ReglaQueDejaAlOrigen implements ReglaDeHecho {
  readonly nombres: readonly string[];

  constructor(private readonly regla: ReglaDeHecho) {
    this.nombres = regla.nombres;
  }

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    if (traeModuloDeOrigen(evento.datos)) return { tipo: 'sin_partida', fechaDelHecho: fechaDeOcurrencia(evento) };
    return this.regla.planear(evento, contexto);
  }
}
