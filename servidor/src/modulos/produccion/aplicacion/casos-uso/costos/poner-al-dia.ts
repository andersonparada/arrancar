import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeCostosActualizados } from '../../../../core/contratos/produccion-costos.contratos.js';
import { RONDAS_DE_PUESTA_AL_DIA, type GrupoDeAjuste } from '../../../dominio/costos.js';
import { CostosActualizados } from '../../../dominio/eventos.js';
import { repartirDiferencia } from '../../../dominio/reparto-de-diferencia.js';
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

/** Lo que le toca a cada producto; el lote queda con los costos nuevos para el ajuste del mes siguiente. */
function partesDe({ productos }: LotePorActualizar, centavos: number) {
  const partes = repartirDiferencia(centavos, productos);
  productos.forEach((producto, i) => (producto.costo += partes[i]!));
  return productos
    .map(({ movimientoDeEntradaId }, i) => ({ movimientoDeEntradaId, montoCentavos: partes[i]! }))
    .filter((parte) => parte.montoCentavos !== 0);
}

/** «Poner al día todo»: lleva cada diferencia pendiente al costo de lo producido y sigue la cadena hasta terminar. */
export class PonerAlDiaLosCostos {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  /**
   * Cada lote va en su propia transacción, para no tener bloqueada media bodega: si uno falla, los anteriores quedan
   * puestos al día.
   * @throws HaceFaltaVerTodasLasBodegas, MesCerrado.
   */
  ejecutar(operador: Operador, { veTodasLasBodegas }: { veTodasLasBodegas: boolean }): Promise<PuestaAlDia> {
    if (!veTodasLasBodegas) throw new HaceFaltaVerTodasLasBodegas();
    return this.porRondas(operador);
  }

  private async porRondas(operador: Operador): Promise<PuestaAlDia> {
    const { unidadDeTrabajo } = this.dependencias;
    const pendientes = () => unidadDeTrabajo.ejecutar(operador, () => lotesPorPonerAlDia(this.dependencias, operador));
    let actualizaciones = 0;
    for (let ronda = 0; ronda < RONDAS_DE_PUESTA_AL_DIA; ronda += 1) {
      const lotes = await pendientes();
      if (lotes.length === 0) break;
      for (const { ordenId } of lotes) {
        actualizaciones += await unidadDeTrabajo.ejecutar(operador, () => this.actualizar(operador, ordenId));
      }
    }
    return { actualizaciones, lotesPendientes: (await pendientes()).length };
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
      partes: partesDe(lote, monto),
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
