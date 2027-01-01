import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  DatosDeActualizacionAnulada,
  DatosDeCostosActualizados,
  DatosDeInsumosDeLoteRecalculados,
} from '../../core/contratos/produccion-costos.contratos.js';
import type {
  DatosDeCorreccionDePesoAnulada,
  DatosDePesoCorregido,
} from '../../core/contratos/produccion-correcciones.contratos.js';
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

export class InsumosRecalculados extends EventoDominio<DatosDeInsumosDeLoteRecalculados> {
  readonly nombre = 'produccion.insumos_recalculados';

  constructor(datos: DatosDeInsumosDeLoteRecalculados) {
    super(datos);
  }
}

export class CostosActualizados extends EventoDominio<DatosDeCostosActualizados> {
  readonly nombre = 'produccion.costos_actualizados';

  constructor(datos: DatosDeCostosActualizados) {
    super(datos);
  }
}

export class ActualizacionAnulada extends EventoDominio<DatosDeActualizacionAnulada> {
  readonly nombre = 'produccion.actualizacion_anulada';

  constructor(datos: DatosDeActualizacionAnulada) {
    super(datos);
  }
}

export class PesoCorregido extends EventoDominio<DatosDePesoCorregido> {
  readonly nombre = 'produccion.correccion_de_peso_aprobada';

  constructor(datos: DatosDePesoCorregido) {
    super(datos);
  }
}

export class CorreccionDePesoAnulada extends EventoDominio<DatosDeCorreccionDePesoAnulada> {
  readonly nombre = 'produccion.correccion_de_peso_anulada';

  constructor(datos: DatosDeCorreccionDePesoAnulada) {
    super(datos);
  }
}
