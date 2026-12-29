import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { DatosDeOrdenAnulada, DatosDeOrdenTerminada } from '../../core/contratos/produccion.contratos.js';

export class OrdenTerminada extends EventoDominio<DatosDeOrdenTerminada> {
  readonly nombre = 'produccion.orden_terminada';

  constructor(datos: DatosDeOrdenTerminada) {
    super(datos);
  }
}

export class OrdenAnulada extends EventoDominio<DatosDeOrdenAnulada> {
  readonly nombre = 'produccion.orden_anulada';

  constructor(datos: DatosDeOrdenAnulada) {
    super(datos);
  }
}
