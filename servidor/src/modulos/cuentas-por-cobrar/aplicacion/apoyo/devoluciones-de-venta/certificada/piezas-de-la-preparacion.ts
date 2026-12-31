import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { ClienteDelSaldoRequerido, SaldoAOtroNombreConDeuda } from '../../../../dominio/camino-de-devolucion.js';
import { esFichaSinNombre } from '../../../../dominio/ficha-sin-nombre.js';
import type { PlanDeDevolucion, PreparadorDeLaDevolucion } from '../preparador.js';
import type { SolicitudDeDevolucionDeVenta } from '../../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../../puertos/puertos-de-devoluciones-de-venta.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';
import { revisarLaFichaDelSaldo } from './identificacion-del-saldo.js';

/** La ficha de la venta si es genérica: para el saldo cuenta como que no hay cliente. */
export async function fichaDeLaVentaSinNombre(
  { clientes }: Pick<DependenciasDeDevolverConCertificador, 'clientes'>,
  { clienteId }: VentaPorDevolver,
): Promise<boolean> {
  return clienteId !== null && esFichaSinNombre((await clientes.ficha(clienteId))?.nombre ?? '');
}

/**
 * A nombre de quién queda el saldo de una venta sin cliente o con ficha genérica; `null` si la venta ya lo tiene o no
 * hace falta.
 */
async function clienteDelSaldoDe(
  dependencias: DependenciasDeDevolverConCertificador,
  { clienteDelSaldoId, destino }: SolicitudDeDevolucionDeVenta,
  venta: VentaPorDevolver,
): Promise<{ id: string; nombre: string } | null> {
  const generica = await fichaDeLaVentaSinNombre(dependencias, venta);
  if (venta.clienteId && (!generica || destino === 'entregar')) return null;
  if (!clienteDelSaldoId) {
    if (destino === 'a_favor') throw new ClienteDelSaldoRequerido();
    return null;
  }
  return fichaParaElSaldo(dependencias, clienteDelSaldoId);
}

async function fichaParaElSaldo(
  { clientes }: DependenciasDeDevolverConCertificador,
  clienteId: string,
): Promise<{ id: string; nombre: string }> {
  const ficha = await clientes.ficha(clienteId);
  if (!ficha?.activo) throw new RecursoNoEncontrado('El cliente');
  if (esFichaSinNombre(ficha.nombre)) throw new ClienteDelSaldoRequerido();
  return { id: clienteId, nombre: ficha.nombre };
}

/**
 * El plan de la devolución sin nota: el saldo a favor nunca queda a nombre de una ficha genérica.
 *
 * @throws ClienteDelSaldoRequerido, SaldoAOtroNombreConDeuda y los de una devolución.
 */
export async function prepararSinNota(
  dependencias: DependenciasDeDevolverConCertificador,
  preparador: PreparadorDeLaDevolucion,
  {
    operador,
    solicitud,
    venta,
  }: { operador: Operador; solicitud: SolicitudDeDevolucionDeVenta; venta: VentaPorDevolver },
): Promise<PlanDeDevolucion> {
  const clienteDelSaldo = await clienteDelSaldoDe(dependencias, solicitud, venta);
  const opciones = { delCertificador: true, porRegularizar: true, clienteDelSaldo };
  const plan = await preparador.preparar(solicitud, operador, opciones);
  const { aFavorCentavos, aLaDeudaCentavos } = plan.reparto;
  if (aFavorCentavos > 0) await exigirFichaDelSaldo(dependencias, operador, plan.venta);
  const aOtroNombre = venta.clienteId !== null && plan.venta.clienteId !== venta.clienteId;
  if (aOtroNombre && aLaDeudaCentavos > 0) throw new SaldoAOtroNombreConDeuda();
  return plan;
}

/** Sin ficha propia se pide escoger una; la escogida se revisa como cualquiera. */
async function exigirFichaDelSaldo(
  dependencias: DependenciasDeDevolverConCertificador,
  operador: Operador,
  venta: VentaPorDevolver,
): Promise<void> {
  if (await fichaDeLaVentaSinNombre(dependencias, venta)) throw new ClienteDelSaldoRequerido();
  await revisarLaFichaDelSaldo(dependencias, operador, venta.clienteId!);
}

export interface NotaYaAnotada {
  abonoId: string;
  totalCentavos: number;
  /** Lo que el abono de la nota ya bajó de la deuda de la venta. */
  aplicadoCentavos: number;
}

/** El abono que la nota certificada dejó en la cartera y cuánto bajó ya la deuda. */
export async function notaYaAnotada(
  { certificaciones, documentos, devolucionesDeVenta }: DependenciasDeDevolverConCertificador,
  { ventaId, certificacionId, datos }: TramiteFel<DatosDeLaDevolucion>,
): Promise<NotaYaAnotada> {
  const certificacion = (await certificaciones.buscar(certificacionId!))!;
  const abono = (await documentos.buscarPorDocumentoDeLibro(certificacion.documentoDeLibroId!, true))!;
  const cargoId = (await devolucionesDeVenta.leerVenta(ventaId))!.cargoId;
  const aplicadoCentavos = cargoId ? await devolucionesDeVenta.aplicadoAlCargo(abono.id, cargoId) : 0;
  const totalCentavos = datos.lineasDeLaNota.reduce((suma, linea) => suma + linea.totalCentavos, 0);
  return { abonoId: abono.id, totalCentavos, aplicadoCentavos };
}
