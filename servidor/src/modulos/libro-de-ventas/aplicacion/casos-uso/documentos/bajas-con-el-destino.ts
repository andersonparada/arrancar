import type { ResultadoDelAvisoDeAnulacion } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DestinoDeDocumentoDeVenta } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { exigirQueLasNotasDeCreditoSigaCabiendo } from '../../../dominio/baja-de-documento.js';
import { DestinoInactivo } from '../../../dominio/errores-de-baja.js';
import type {
  DestinosDeVenta,
  DocumentoGuardadoDeVenta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';

const NOMBRES_DE_DESTINO: Record<DestinoDeDocumentoDeVenta, string> = {
  'cuentas-por-cobrar': 'Ventas y cobros',
};

/**
 * Los avisos no llegan a un módulo desactivado, y la llave del destino impediría eliminar; para que ninguna baja deje
 * al destino sin enterarse, el documento solo se da de baja si su destino está activo.
 * @throws DestinoInactivo
 */
async function exigirDestinoActivo(destinos: DestinosDeVenta, operador: Operador, destino: DestinoDeDocumentoDeVenta) {
  if (!(await destinos.activos(operador)).includes(destino)) throw new DestinoInactivo(NOMBRES_DE_DESTINO[destino]);
}

/**
 * Avisa que el documento se va a anular (`documento_por_anular`). Sin destino el aviso va igual: otros módulos (Ganadería)
 * ligan documentos registrados directo en el libro; solo con destino se exige que esté activo.
 */
export async function avisarAnulacion(
  destinos: DestinosDeVenta,
  operador: Operador,
  aviso: { documentoId: string; destino: DestinoDeDocumentoDeVenta | null; motivo: string },
): Promise<ResultadoDelAvisoDeAnulacion> {
  if (aviso.destino) await exigirDestinoActivo(destinos, operador, aviso.destino);
  return destinos.avisarPorAnular(operador, aviso);
}

/** Avisa que el documento se va a eliminar (`documento_por_eliminar`); igual que al anular, también sin destino. */
export async function avisarEliminacion(
  destinos: DestinosDeVenta,
  operador: Operador,
  aviso: { documentoId: string; destino: DestinoDeDocumentoDeVenta | null },
): Promise<void> {
  if (aviso.destino) await exigirDestinoActivo(destinos, operador, aviso.destino);
  await destinos.avisarPorEliminar(operador, aviso);
}

/**
 * Anular o eliminar una nota de débito: las notas de crédito de su factura deben seguir cabiendo sin ella. Toma la
 * factura con `for update`, así una nota de crédito en curso espera.
 * @throws NotaDeDebitoSostieneNotasDeCredito
 */
export async function exigirQueLasNotasSigaCabiendo(
  repositorio: Pick<RepositorioDeDocumentosDeVenta, 'facturaConNotas'>,
  guardado: DocumentoGuardadoDeVenta,
): Promise<void> {
  const { ficha } = guardado;
  if (ficha.tipo !== 'nota_de_debito' || !ficha.documentoAfectadoId) return;
  const factura = await repositorio.facturaConNotas(ficha.documentoAfectadoId, true);
  if (!factura) return;
  const nota = { total: aCentavos(ficha.totales.total), iva: aCentavos(ficha.totales.iva) };
  exigirQueLasNotasDeCreditoSigaCabiendo(factura, nota);
}
