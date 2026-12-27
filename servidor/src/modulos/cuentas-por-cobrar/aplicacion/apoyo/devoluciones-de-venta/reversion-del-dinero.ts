import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SaldoDeLaDevolucionUsado } from '../../../dominio/errores-de-devolucion-de-venta.js';
import { DevolucionAnulada } from '../../../dominio/eventos-de-saldo.js';
import type { DevolucionPorAnular, LoMovidoPorLaDevolucion } from '../../puertos/puertos-de-anulacion-de-devolucion.js';
import type { DependenciasDeAnularDevolucion } from './dependencias-de-anulacion.js';

export interface ReversionDelDinero {
  operador: Operador;
  devolucion: DevolucionPorAnular;
  movido: LoMovidoPorLaDevolucion;
  motivo: string;
  hoy: string;
}

/** La salida del turno vuelve al cajón, mientras ese turno siga abierto. @throws TurnoNoAbierto */
async function devolverAlTurno(
  { movimientos, turnos }: DependenciasDeAnularDevolucion,
  { operador, movido, motivo }: ReversionDelDinero,
): Promise<void> {
  if (!movido.movimientoDeCajaId) return;
  const movimiento = (await movimientos.bloquear(movido.movimientoDeCajaId))!;
  const turno = await turnos.bloquear(movimiento.instantanea().turnoId, 'compartir');
  turno?.exigirAbierto();
  movimiento.anularConSuDevolucion();
  await movimientos.guardarAnulacion(movimiento, { anuladoPor: operador.usuarioId, motivo });
}

/** La devolución de saldo con la que salió se anula, con su movimiento de Bancos si lo tuvo. */
async function anularElSaldo(
  dependencias: DependenciasDeAnularDevolucion,
  { operador, movido, motivo, hoy }: ReversionDelDinero,
): Promise<void> {
  const { devoluciones, banco, publicadorDeEventos } = dependencias;
  if (!movido.saldo) return;
  const { id, movimientoId } = movido.saldo;
  if (movimientoId) await banco.anular(operador, { documentoId: id, movimientoId, motivo, fecha: hoy });
  await devoluciones.anular(id, { anuladoPor: operador.usuarioId, motivo });
  await publicadorDeEventos.publicar([await eventoDelSaldo(dependencias, { operador, id, hoy })]);
}

async function eventoDelSaldo(
  { devoluciones }: DependenciasDeAnularDevolucion,
  { operador, id, hoy }: { operador: Operador; id: string; hoy: string },
) {
  const devolucion = (await devoluciones.bloquear(id))!;
  const { clienteId, fecha, montoCentavos, medio, movimientoId, origenes } = devolucion;
  return new DevolucionAnulada({
    ...{ empresaId: operador.empresaId, devolucionId: id, clienteId, fecha, montoCentavos, medio, movimientoId },
    ...{ referencia: devolucion.referencia, origenes, fechaDeAnulacion: hoy, cargosAnulados: [] },
  });
}

/** Lo que la rebaja dejó libre tiene que seguir libre: si no, ya se usó. @throws SaldoDeLaDevolucionUsado */
async function exigirSaldoSinUsar(
  { consultasDeDocumentos }: DependenciasDeAnularDevolucion,
  { devolucion, movido }: ReversionDelDinero,
  abonoId: string | null,
): Promise<void> {
  if (!abonoId) return;
  const libre = (await consultasDeDocumentos.buscar(abonoId))?.saldoCentavos ?? 0;
  const delDinero = movido.saldo ? devolucion.entregadoCentavos : 0;
  if (libre < devolucion.aFavorCentavos + delDinero) throw new SaldoDeLaDevolucionUsado();
}

/** El dinero primero: la cartera no deja anular un abono con devoluciones de saldo vigentes. */
export async function revertirElDinero(
  dependencias: DependenciasDeAnularDevolucion,
  reversion: ReversionDelDinero,
  abonoId: string | null,
): Promise<void> {
  await devolverAlTurno(dependencias, reversion);
  await anularElSaldo(dependencias, reversion);
  await exigirSaldoSinUsar(dependencias, reversion, abonoId);
}
