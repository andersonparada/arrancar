import '../../core/contratos/planilla.contratos.js';
import type { LineaDeEventoDePlanilla } from '../../core/contratos/planilla.contratos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import type { DestinoDelCosto } from './datos-de-puesto.js';
import { NATURALEZAS, naturalezaSinDetalleDeEmbargo, type Naturaleza } from './naturalezas.js';

type DatosDeAprobada = EventosDominio['planilla.planilla_aprobada'];
type DatosDeAnulada = EventosDominio['planilla.planilla_anulada'];

/** Se aprobó una planilla. Se publica dentro de la transacción de la aprobación. */
export class PlanillaAprobada extends EventoDominio<DatosDeAprobada> {
  readonly nombre = 'planilla.planilla_aprobada';

  constructor(datos: DatosDeAprobada) {
    super(datos);
  }
}

/** Se anuló una planilla aprobada. Se publica dentro de la transacción de la anulación. */
export class PlanillaAnulada extends EventoDominio<DatosDeAnulada> {
  readonly nombre = 'planilla.planilla_anulada';

  constructor(datos: DatosDeAnulada) {
    super(datos);
  }
}

/** Una línea de un recibo con el destino de su costo, tal como la lee la base para armar el evento. */
export interface LineaParaElEvento {
  trabajadorId: string;
  conceptoId: string;
  tipo: LineaDeEventoDePlanilla['tipo'];
  naturaleza: Naturaleza;
  destino: DestinoDelCosto;
  localidadId: string;
  /** Centavos. */
  monto: number;
}

/** Las provisiones y lo que las cancela llevan al trabajador: el auxiliar de provisiones es por persona (C2). */
const llevaTrabajador = ({ tipo, naturaleza }: LineaParaElEvento): boolean =>
  tipo === 'provision' || 'cancelaProvision' in NATURALEZAS[naturaleza];

/**
 * Las líneas del evento: agregadas por concepto, destino y localidad del costo; las de provisión y las que cancelan una
 * provisión van por trabajador. Las líneas en cero no se informan.
 */
export function lineasDelEvento(filas: readonly LineaParaElEvento[]): LineaDeEventoDePlanilla[] {
  const agregadas = new Map<string, LineaDeEventoDePlanilla>();
  for (const fila of filas.filter(({ monto }) => monto > 0)) {
    const trabajadorId = llevaTrabajador(fila) ? fila.trabajadorId : null;
    const llave = [fila.conceptoId, fila.destino, fila.localidadId, trabajadorId ?? ''].join('|');
    const actual = agregadas.get(llave);
    agregadas.set(llave, {
      conceptoId: fila.conceptoId,
      tipo: fila.tipo,
      naturaleza: naturalezaSinDetalleDeEmbargo(fila.naturaleza),
      destino: fila.destino,
      localidadId: fila.localidadId,
      moduloDeRubro: null,
      montoCentavos: (actual?.montoCentavos ?? 0) + fila.monto,
      trabajadorId,
    });
  }
  return [...agregadas.values()];
}
