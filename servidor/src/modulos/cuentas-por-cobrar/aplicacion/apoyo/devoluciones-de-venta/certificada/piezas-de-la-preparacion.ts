import { RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import { ClienteDelSaldoRequerido } from '../../../../dominio/camino-de-devolucion.js';
import type { SolicitudDeDevolucionDeVenta } from '../../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../../puertos/puertos-de-devoluciones-de-venta.js';
import type { DatosDeLaDevolucion, TramiteFel } from '../../../puertos/puertos-de-tramites-fel.js';
import type { DependenciasDeDevolverConCertificador } from './dependencias.js';

/** A nombre de quién queda el saldo de una venta sin cliente; `null` si la venta ya lo tiene o no hace falta. */
export async function clienteDelSaldoDe(
  { clientes }: DependenciasDeDevolverConCertificador,
  { clienteDelSaldoId, destino }: SolicitudDeDevolucionDeVenta,
  venta: VentaPorDevolver,
): Promise<{ id: string; nombre: string } | null> {
  if (venta.clienteId) return null;
  if (!clienteDelSaldoId) {
    if (destino === 'a_favor') throw new ClienteDelSaldoRequerido();
    return null;
  }
  const ficha = await clientes.ficha(clienteDelSaldoId);
  if (!ficha?.activo) throw new RecursoNoEncontrado('El cliente');
  return { id: clienteDelSaldoId, nombre: ficha.nombre };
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
