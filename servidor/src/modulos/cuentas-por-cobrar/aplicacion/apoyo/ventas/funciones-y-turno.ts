import type { Caja } from '../../../dominio/caja.js';
import {
  CajaDirectaConCajaEncendida,
  FuncionApagada,
  FuncionesSinConfigurar,
  TurnoNoAbierto,
} from '../../../dominio/errores-de-ventas.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';
import type { ConsultasParaVender, FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';

/** Con la caja encendida se vende con turno; la directa solo se usa con la caja apagada (§24.3). */
export async function funcionesParaVender(
  paraVender: ConsultasParaVender,
  caja: Caja,
  solicitud: Pick<SolicitudDeVenta, 'condicion' | 'pagos'>,
): Promise<FuncionesDeLaEmpresa> {
  const funciones = await paraVender.funciones();
  if (!funciones) throw new FuncionesSinConfigurar('La empresa no tiene configuradas sus funciones de ventas.');
  const alFiado = solicitud.condicion === 'credito' && solicitud.pagos.length === 0;
  if (caja.esDirecta && funciones.caja && !alFiado) {
    throw new CajaDirectaConCajaEncendida('Con la caja encendida, la venta directa solo se hace a crédito sin pago.');
  }
  if (!caja.esDirecta && !funciones.caja) {
    throw new FuncionApagada('La caja está apagada para esta empresa: venda en la caja «Venta directa».');
  }
  return funciones;
}

/** El turno abierto de la caja, bloqueado; nulo en la caja directa. */
export async function turnoParaVender(paraVender: ConsultasParaVender, caja: Caja): Promise<string | null> {
  if (caja.esDirecta) return null;
  const turnoId = await paraVender.turnoAbierto(caja.id.valor);
  if (!turnoId) throw new TurnoNoAbierto('La caja no tiene un turno abierto: ábralo para vender.');
  return turnoId;
}
