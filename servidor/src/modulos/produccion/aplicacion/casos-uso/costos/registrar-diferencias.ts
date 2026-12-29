import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InsumosRecalculados } from '../../../dominio/eventos.js';
import type { DiferenciaRegistrada, PedidoDeDiferencias } from '../../puertos/repositorio-de-costos.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';

function porLote(lineas: readonly DiferenciaRegistrada[]): Map<string, DiferenciaRegistrada[]> {
  const lotes = new Map<string, DiferenciaRegistrada[]>();
  for (const linea of lineas) lotes.set(linea.ordenId, [...(lotes.get(linea.ordenId) ?? []), linea]);
  return lotes;
}

/**
 * Anota lo que cambió el costo de lo que consumieron los lotes y lo anuncia, un evento por lote. Corre dentro de la
 * transacción de quien causó el cambio, que puede no ver las bodegas del lote: la base lo lee por él. El monto solo va
 * al evento, nunca a una respuesta.
 */
export class RegistrarDiferenciasDeCosto {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  async ejecutar(operador: Operador, pedido: PedidoDeDiferencias): Promise<void> {
    if (pedido.movimientos.length + pedido.documentos.length === 0) return;
    const registradas = await this.dependencias.costos.registrar(pedido);
    if (registradas.length === 0) return;
    const abiertas = await this.enFechaAbierta(operador, registradas);
    const eventos = [...porLote(abiertas)].map(([ordenId, lineas]) => this.eventoDe(operador, ordenId, lineas));
    await this.dependencias.publicadorDeEventos.publicar(eventos);
  }

  private eventoDe({ empresaId }: Operador, ordenId: string, lineas: readonly DiferenciaRegistrada[]) {
    // Si sus cambios son de días distintos, la partida va con el último.
    const fecha = lineas
      .map((linea) => linea.fecha)
      .sort()
      .at(-1)!;
    const renglones = lineas.map(({ ordenId: _, ...renglon }) => renglon);
    return new InsumosRecalculados({ empresaId, ordenId, fecha, renglones });
  }

  /** Con el mes del hecho ya cerrado, el primer día abierto; una consulta por fecha distinta. */
  private async enFechaAbierta(operador: Operador, lineas: readonly DiferenciaRegistrada[]) {
    const abiertas = new Map<string, string>();
    for (const { fecha } of lineas) {
      if (abiertas.has(fecha)) continue;
      abiertas.set(fecha, (await this.dependencias.fechas.primerDiaAbierto(operador, fecha)) ?? fecha);
    }
    return lineas.map((linea) => ({ ...linea, fecha: abiertas.get(linea.fecha)! }));
  }
}
