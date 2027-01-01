import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DestinoDeDocumento } from '../../../dominio/destinos-de-documento.js';
import { DestinoInactivo } from '../../../dominio/errores-de-baja.js';
import type { AvisoDeAnulacion, AvisoDeBaja, DestinosDeDocumentos } from '../../puertos/puertos-de-documentos.js';

/** Cómo se llama cada destino ante el usuario. */
const NOMBRES_DE_DESTINO: Record<DestinoDeDocumento, string> = {
  'cuentas-por-pagar': 'Cuentas por pagar',
  'caja-chica': 'Caja chica',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
  'libro-de-compras': 'Libro de compras',
};

/**
 * Los avisos no llegan a un módulo desactivado, y la llave del destino impediría eliminar; para que ninguna baja deje
 * al destino sin enterarse, el documento solo se da de baja si su destino está activo.
 * @throws DestinoInactivo si el módulo de destino no está activo en la cuenta.
 */
async function exigirDestinoActivo(destinos: DestinosDeDocumentos, operador: Operador, aviso: AvisoDeBaja) {
  const { destino, origen } = aviso;
  if (origen === destino) return;
  if (!(await destinos.atiende(operador, destino))) throw new DestinoInactivo(NOMBRES_DE_DESTINO[destino]);
}

/** Avisa al destino que el documento se va a anular; si la pidió el propio destino (`origen`), él no la atiende otra vez pero los demás oyentes sí. */
export async function avisarAnulacion(
  destinos: DestinosDeDocumentos,
  operador: Operador,
  aviso: AvisoDeBaja & Pick<AvisoDeAnulacion, 'motivo' | 'causa'>,
): Promise<void> {
  await exigirDestinoActivo(destinos, operador, aviso);
  await destinos.avisarPorAnular(operador, aviso);
}

/** Avisa al destino que el documento se va a eliminar; si la pidió el propio destino (`origen`), él no la atiende otra vez pero los demás oyentes sí. */
export async function avisarEliminacion(
  destinos: DestinosDeDocumentos,
  operador: Operador,
  aviso: AvisoDeBaja,
): Promise<void> {
  await exigirDestinoActivo(destinos, operador, aviso);
  await destinos.avisarPorEliminar(operador, aviso);
}
