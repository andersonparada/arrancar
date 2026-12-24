import { and, eq, isNotNull } from 'drizzle-orm';
import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { ManoDeObraDePlanilla } from '../aplicacion/puertos/mano-de-obra.js';
import type { LaborPendiente } from '../dominio/mano-de-obra-estimada.js';
import { labores } from './persistencia/labores.tablas.js';

interface LaborDePlanilla {
  laborDelDiaId: string;
  localidadId: string;
  fecha: string;
}

async function laboresDelCiclo(cicloId: string): Promise<LaborDePlanilla[]> {
  const filas = await transaccionEnCurso()
    .select({ laborDelDiaId: labores.laborDelDiaId, localidadId: labores.localidadId, fecha: labores.fecha })
    .from(labores)
    .where(and(eq(labores.cicloId, cicloId), eq(labores.estado, 'vigente'), isNotNull(labores.laborDelDiaId)));
  return filas.map((fila) => ({ ...fila, laborDelDiaId: fila.laborDelDiaId! }));
}

/** Pide a Planilla, en la misma transacción, lo pendiente de las labores de la siembra. */
export class ManoDeObraEnMediador implements ManoDeObraDePlanilla {
  private readonly modulos = new ModulosActivosDeLaCuentaEnRegistro();

  async delCiclo(operador: Operador, cicloId: string): Promise<LaborPendiente[] | null> {
    if (!(await this.modulos.activosPara(operador.cuentaId)).has('planilla')) return null;
    const suyas = await laboresDelCiclo(cicloId);
    if (suyas.length === 0) return null;
    const fechas = suyas.map(({ fecha }) => fecha).sort();
    const pedido = { localidadId: suyas[0]!.localidadId, desde: fechas[0]!, hasta: fechas.at(-1)! };
    const pendientes = await mediador.enviar(operador, 'planilla.costo_estimado_de_labores', pedido);
    const ids = new Set(suyas.map(({ laborDelDiaId }) => laborDelDiaId));
    return pendientes.filter(({ laborDelDiaId }) => ids.has(laborDelDiaId));
  }
}
