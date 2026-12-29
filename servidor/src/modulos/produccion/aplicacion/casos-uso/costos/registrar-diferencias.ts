import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { InsumosRecalculados } from '../../../dominio/eventos.js';
import type { DiferenciaRegistrada, PedidoDeDiferencias } from '../../puertos/repositorio-de-costos.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import { enFechaDeAsiento } from './grupos-de-ajuste.js';

/** Un grupo por lote y mes: lo de diciembre no se va a enero porque el mismo cambio trajo algo de enero. */
function porLoteYMes(lineas: readonly DiferenciaRegistrada[]): DiferenciaRegistrada[][] {
  const grupos = new Map<string, DiferenciaRegistrada[]>();
  for (const linea of lineas) {
    const llave = `${linea.ordenId} ${linea.fecha.slice(0, 7)}`;
    grupos.set(llave, [...(grupos.get(llave) ?? []), linea]);
  }
  return [...grupos.values()];
}

/**
 * Anota lo que cambió el costo de lo que consumieron los lotes y lo anuncia, un evento por lote y mes. Corre dentro de la
 * transacción de quien causó el cambio, que puede no ver las bodegas del lote: la base lo lee por él. El monto solo va
 * al evento, nunca a una respuesta.
 */
export class RegistrarDiferenciasDeCosto {
  constructor(private readonly dependencias: DependenciasDeCostos) {}

  async ejecutar(operador: Operador, pedido: PedidoDeDiferencias): Promise<void> {
    if (pedido.movimientos.length + pedido.documentos.length === 0) return;
    const registradas = await this.dependencias.costos.registrar(pedido);
    if (registradas.length === 0) return;
    const abiertas = await enFechaDeAsiento(this.dependencias.fechas, operador, registradas);
    const eventos = porLoteYMes(abiertas).map((lineas) => this.eventoDe(operador, lineas));
    await this.dependencias.publicadorDeEventos.publicar(eventos);
  }

  private eventoDe({ empresaId }: Operador, lineas: ReadonlyArray<DiferenciaRegistrada & { fechaDelHecho?: string }>) {
    // Si sus cambios son de días distintos del mes, la partida va con el último.
    const fecha = lineas
      .map((linea) => linea.fecha)
      .sort()
      .at(-1)!;
    const renglones = lineas.map(({ ordenId: _, fechaDelHecho: __, ...renglon }) => renglon);
    return new InsumosRecalculados({ empresaId, ordenId: lineas[0]!.ordenId, fecha, renglones });
  }
}
