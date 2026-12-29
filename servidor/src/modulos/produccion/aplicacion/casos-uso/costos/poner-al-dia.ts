import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeCostosActualizados } from '../../../../core/contratos/produccion-costos.contratos.js';
import { RONDAS_DE_PUESTA_AL_DIA, type GrupoDeAjuste } from '../../../dominio/costos.js';
import { CostosActualizados } from '../../../dominio/eventos.js';
import { HaceFaltaVerTodasLasBodegas } from '../../errores.js';
import type { LotePorActualizar } from '../../puertos/repositorio-de-costos.js';
import { RECURSO_DE_COSTOS, type DependenciasDeCostos } from './dependencias-de-costos.js';
import { ajustesPendientes, lotesPorPonerAlDia } from './grupos-de-ajuste.js';

export interface PuestaAlDia {
  /** Cuántas entradas de producción cambiaron de costo. */
  actualizaciones: number;
  /** Lotes que siguen pendientes (la cadena no terminó en las rondas previstas). */
  lotesPendientes: number;
}

interface Ajuste {
  lote: LotePorActualizar;
  /** Lo de un mes. */
  grupo: GrupoDeAjuste<{ id: string }>;
}

/** «Poner al día todo»: lleva cada diferencia pendiente al costo de lo producido y sigue la cadena hasta terminar. */
export class PonerAlDiaLosCostos {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /** @throws HaceFaltaVerTodasLasBodegas, MesCerrado. */
  ejecutar(operador: Operador, { veTodasLasBodegas }: { veTodasLasBodegas: boolean }): Promise<PuestaAlDia> {
    if (!veTodasLasBodegas) throw new HaceFaltaVerTodasLasBodegas();
    const { unidadDeTrabajo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      let actualizaciones = 0;
      const pendientes = () => lotesPorPonerAlDia(this.dependencias, operador);
      for (let ronda = 0; ronda < RONDAS_DE_PUESTA_AL_DIA; ronda += 1) {
        const lotes = await pendientes();
        if (lotes.length === 0) break;
        for (const { ordenId } of lotes) actualizaciones += await this.actualizar(operador, ordenId);
      }
      return { actualizaciones, lotesPendientes: (await pendientes()).length };
    });
  }

  /** Lo pendiente se lee ya con el lote bloqueado: dos puestas al día a la vez no lo cuentan dos veces. */
  private async actualizar(operador: Operador, ordenId: string): Promise<number> {
    const { costos, fechas } = this.dependencias;
    const lote = await costos.bloquear(ordenId);
    if (!lote) return 0;
    const grupos = await ajustesPendientes(fechas, operador, lote);
    for (const grupo of grupos) await this.anotar(operador, await this.ajustar(operador, { lote, grupo }));
    return grupos.length;
  }

  /** Mueve el inventario y deja la puesta al día escrita. */
  private async ajustar(operador: Operador, datos: Ajuste) {
    const { lote } = datos;
    const { fecha, montoCentavos: monto, diferencias } = datos.grupo;
    const { inventario, costos } = this.dependencias;
    const id = randomUUID();
    const respuesta = await inventario.ajustarCosto(operador, {
      ...{ modulo: 'produccion', documentoDeOrigenId: id, origenDeLasEntradas: [lote.ordenId], fecha },
      ...{ entradas: [lote.documentoDeEntradaId], montoCentavos: monto, base: 'valor' as const },
      partes: [{ movimientoDeEntradaId: lote.movimientoDeEntradaId, montoCentavos: monto }],
      observaciones: `Costos del lote de producción n.º ${lote.numero}`,
    });
    const { documentoId, repartos, ...politica } = respuesta;
    const absorbido = repartos.reduce((suma, r) => suma + r.absorbidoCentavos, 0);
    await costos.agregar(
      {
        ...{ id, ordenId: lote.ordenId, fecha, montoCentavos: monto, documentoDeAjusteId: documentoId },
        ...{ absorbidoCentavos: absorbido, aResultadosCentavos: monto - absorbido },
      },
      diferencias.map((diferencia) => diferencia.id),
    );
    const cambio = { actualizacionId: id, ordenId: lote.ordenId, numero: lote.numero };
    return { ...cambio, fecha, diferenciaCentavos: monto, entradas: repartos, ...politica };
  }

  private async anotar(operador: Operador, cambio: Omit<DatosDeCostosActualizados, 'empresaId'>) {
    const { auditoria, publicadorDeEventos } = this.dependencias;
    const id = cambio.actualizacionId;
    await auditoria.registrar({ recurso: RECURSO_DE_COSTOS, registroId: id, accion: 'crear', anterior: null });
    await publicadorDeEventos.publicar([new CostosActualizados({ empresaId: operador.empresaId, ...cambio })]);
  }
}
