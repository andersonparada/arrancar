import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cargosPorLoDevuelto, type CargoPorDevolucion } from '../../../dominio/cobros/cargo-por-devolucion.js';
import type { Cobro } from '../../../dominio/cobros/cobro.js';
import type { DocumentoNuevo } from '../../puertos/puertos-de-documentos.js';
import type { DependenciasDeRechazar } from './dependencias-de-rechazos.js';

/** Los cargos que van a nacer; las líneas se leen con los recibos ya bloqueados. */
export async function cargosPorNacer(
  { rechazos }: Pick<DependenciasDeRechazar, 'rechazos'>,
  recibos: readonly Cobro[],
  fecha: string,
): Promise<CargoPorDevolucion[]> {
  const lineas = await rechazos.lineasDevueltas(recibos.map(({ id }) => id));
  return cargosPorLoDevuelto(recibos, lineas, fecha);
}

const comoDocumento = (cargo: CargoPorDevolucion): DocumentoNuevo => ({
  id: cargo.id,
  origen: 'cheque_rechazado',
  devolucionDeSaldoId: cargo.devolucionDeSaldoId,
  documentoId: null,
  tipo: cargo.tipo,
  clase: 'cargo',
  clienteId: cargo.clienteId,
  serie: null,
  numero: cargo.numero,
  documentoAfectadoId: null,
  fechaEmision: cargo.fecha,
  vencimiento: cargo.fecha,
  totalCentavos: cargo.montoCentavos,
});

export async function crearCargos(
  { documentos }: Pick<DependenciasDeRechazar, 'documentos'>,
  cargos: readonly CargoPorDevolucion[],
): Promise<void> {
  for (const cargo of cargos) await documentos.agregar(comoDocumento(cargo));
}

/** Cómo queda el cargo en la auditoría del recibo. */
export const cargoEnLaAuditoria = ({ id, numero, fecha, montoCentavos }: CargoPorDevolucion) => ({
  id,
  documento: `Dinero devuelto ${numero}`,
  fecha,
  monto: deCentavos(montoCentavos),
});
