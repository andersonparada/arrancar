import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { razonParaNoHacerNota } from '../../../dominio/nota-de-venta.js';
import type { CertificacionGuardada } from '../../puertos/puertos-de-certificaciones.js';
import type { VentaPorCertificar } from '../../puertos/puertos-de-certificacion-de-venta.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { hayReemplazoEnTramite } from '../notas-rechazadas/en-tramite.js';
import type { DependenciasDeNotasDeVenta } from './dependencias.js';

export interface SituacionDeLaVenta {
  venta: VentaPorDevolver;
  /** Con su receptor, sus líneas y la conexión de su forma. */
  detalle: VentaPorCertificar;
  factura: CertificacionGuardada;
  /** Por qué no cabe una nota; `null` si cabe. */
  razon: string | null;
}

const TRAMITE_PENDIENTE =
  'La venta tiene una anulación o una devolución pendiente con el certificador: termínela antes.';
const NOTA_PENDIENTE = 'Hay una nota de esta venta esperando al certificador: espere su respuesta.';

async function pendienteDe(
  { tramites, notas, rechazadasPorLaSat }: DependenciasDeNotasDeVenta,
  ventaId: string,
): Promise<string | null> {
  if (await tramites.vivoDeLaVenta(ventaId)) return TRAMITE_PENDIENTE;
  const deLaVenta = await notas.deLaVenta(ventaId);
  if (deLaVenta.some((nota) => nota.estado === 'en_tramite')) return NOTA_PENDIENTE;
  return (await hayReemplazoEnTramite(rechazadasPorLaSat, ventaId)) ? NOTA_PENDIENTE : null;
}

async function razonDe(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  { venta, detalle, factura }: Omit<SituacionDeLaVenta, 'razon'>,
): Promise<string | null> {
  const razon = razonParaNoHacerNota({
    ...{ estado: venta.estado, estadoFiscal: venta.estadoFiscal, entregada: venta.entregada },
    ...{ clienteId: venta.clienteId, claseDeReceptor: detalle.receptor.clase },
    facturaVigente: factura.estadoSat === 'vigente' && factura.documentoDeLibroId !== null,
    notasAConsumidorFinal: await dependencias.ajustes.notasAConsumidorFinal(operador),
  });
  return razon ?? pendienteDe(dependencias, venta.id);
}

/** La venta, su factura y su detalle; `null` si no se ve o no la facturó el certificador. */
async function leerLaVenta(
  { ventas, porCertificar, certificaciones }: DependenciasDeNotasDeVenta,
  { ventaId, bloquear }: { ventaId: string; bloquear: boolean },
): Promise<Omit<SituacionDeLaVenta, 'razon'> | null> {
  const venta = await (bloquear ? ventas.bloquearVenta(ventaId) : ventas.leerVenta(ventaId));
  if (!venta?.certificacionId) return null;
  const factura = await certificaciones.buscar(venta.certificacionId);
  if (!factura) return null;
  // Solo la venta con certificador guarda la conexión de su forma.
  const detalle = await porCertificar.leer(ventaId);
  return detalle.conexionId ? { venta, detalle, factura } : null;
}

/**
 * La venta facturada por el certificador; con `bloquear`, tomada hasta que termine la transacción.
 * @throws RecursoNoEncontrado si no se ve, no lleva certificador o Factura electrónica está apagada.
 */
export async function situacionDeLaVenta(
  dependencias: DependenciasDeNotasDeVenta,
  operador: Operador,
  { ventaId, bloquear = false }: { ventaId: string; bloquear?: boolean },
): Promise<SituacionDeLaVenta> {
  const activos = await dependencias.modulos.estanActivos(operador);
  const situacion = activos ? await leerLaVenta(dependencias, { ventaId, bloquear }) : null;
  if (!situacion) throw new RecursoNoEncontrado('La venta');
  return { ...situacion, razon: await razonDe(dependencias, operador, situacion) };
}
