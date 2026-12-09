import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { periodoDeFecha } from '../../../dominio/periodo.js';
import type { CalendarioParaPreguntas } from '../../puertos/puertos-de-estado-de-la-fecha.js';

/** Lo que Contabilidad contesta sobre una fecha (`contabilidad.estado_de_la_fecha`, §8). */
export interface EstadoDeLaFecha {
  /** El mes de la fecha admite cambios (está abierto, o todavía no existe). */
  abierta: boolean;
  /** El primer día en que se puede escribir desde la fecha; con la fecha abierta, ella misma. */
  primerDiaAbierto: string | null;
  /** El mes ya no se reabre (se imprimió en definitivo o cerró el ejercicio). */
  definitiva: boolean;
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  calendario: CalendarioParaPreguntas;
}

/**
 * Responde la pregunta que Bancos y el Libro de compras hacen antes de anular o eliminar: si el mes de la fecha ya cerró.
 * Con el mes cerrado, quien pregunta no ofrece deshacer «como si nunca hubiera existido» (el veto lo atraparía igual).
 * Solo lee: no crea el mes.
 */
export class ResponderEstadoDeLaFecha {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { fecha }: { fecha: string }): Promise<EstadoDeLaFecha> {
    const { unidadDeTrabajo, calendario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const estado = await calendario.estadoDelMes(periodoDeFecha(fecha, false));
      const abierta = estado === null || estado === 'abierto';
      return {
        abierta,
        primerDiaAbierto: abierta ? fecha : await calendario.primerDiaAbierto(fecha),
        definitiva: estado === 'definitivo',
      };
    });
  }
}
