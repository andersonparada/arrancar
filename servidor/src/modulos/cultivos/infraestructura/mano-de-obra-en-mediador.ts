import { and, eq, isNotNull } from 'drizzle-orm';
import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import '../../core/contratos/planilla-cuota-minima.contratos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type {
  LaborDelDiaAnotada,
  ManoDeObraDePlanilla,
  ManoDeObraPorSumar,
  PrestacionesDeLoEstimado,
} from '../aplicacion/puertos/mano-de-obra.js';
import { laboresSinPagar, type LaborPendiente } from '../dominio/mano-de-obra-estimada.js';
import { labores } from './persistencia/labores.tablas.js';

async function laboresDelCiclo(cicloId: string): Promise<LaborDelDiaAnotada[]> {
  const filas = await transaccionEnCurso()
    .select({ laborDelDiaId: labores.laborDelDiaId, localidadId: labores.localidadId, fecha: labores.fecha })
    .from(labores)
    .where(and(eq(labores.cicloId, cicloId), eq(labores.estado, 'vigente'), isNotNull(labores.laborDelDiaId)));
  return filas.map((fila) => ({ ...fila, laborDelDiaId: fila.laborDelDiaId! }));
}

/** Lo pendiente de unas labores de una misma finca, según Planilla. */
function pendientesDe(operador: Operador, deLaFinca: readonly LaborDelDiaAnotada[]): Promise<LaborPendiente[]> {
  const fechas = deLaFinca.map(({ fecha }) => fecha).sort();
  return mediador.enviar(operador, 'planilla.costo_estimado_de_labores', {
    localidadId: deLaFinca[0]!.localidadId,
    desde: fechas[0]!,
    hasta: fechas.at(-1)!,
    laboresDelDia: deLaFinca.map(({ laborDelDiaId }) => laborDelDiaId),
  });
}

/** Pide a Planilla, en la misma transacción, lo pendiente de las labores de la siembra. */
export class ManoDeObraEnMediador implements ManoDeObraDePlanilla, ManoDeObraPorSumar, PrestacionesDeLoEstimado {
  private readonly modulos = new ModulosActivosDeLaCuentaEnRegistro();

  async porOmision(operador: Operador): Promise<number | null> {
    const { cuentaId, empresaId } = operador;
    const clave = 'cultivos.jornales.factor_de_prestaciones';
    if ((await configuracion.lector.origenDe(clave, { cuentaId, empresaId })) !== 'predeterminado') return null;
    return (await mediador.enviar(operador, 'planilla.prestaciones_que_provisiona', {})).factorDePrestaciones;
  }

  async delCiclo(operador: Operador, cicloId: string): Promise<LaborPendiente[] | null> {
    if (!(await this.usaPlanilla(operador))) return null;
    const suyas = await laboresDelCiclo(cicloId);
    return suyas.length === 0 ? null : pendientesDe(operador, suyas);
  }

  async faltaPorSumar(operador: Operador, anotadas: readonly LaborDelDiaAnotada[]): Promise<boolean> {
    if (anotadas.length === 0 || !(await this.usaPlanilla(operador))) return false;
    // Planilla estima por finca.
    for (const finca of new Set(anotadas.map(({ localidadId }) => localidadId))) {
      const deLaFinca = anotadas.filter(({ localidadId }) => localidadId === finca);
      if (laboresSinPagar(await pendientesDe(operador, deLaFinca)) > 0) return true;
    }
    return false;
  }

  async cuotaMinimaSinRepartir(operador: Operador, { desde, hasta }: { desde: string; hasta: string }) {
    if (!(await this.usaPlanilla(operador))) return 0;
    const pedido = { desde, hasta };
    return (await mediador.enviar(operador, 'planilla.cuota_minima_sin_repartir', pedido)).montoCentavos;
  }

  private async usaPlanilla({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulos.activosPara(cuentaId)).has('planilla');
  }
}
