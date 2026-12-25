import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DocumentoYaAnulado, MesCerrado, MesCerradoEnContabilidad } from '../../../dominio/errores-de-kardex.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';

/**
 * Lo que se anula está vigente y su mes abierto. El mes cerrado en Contabilidad se trata como el cerrado en Inventarios
 * (mismo código, `mes_cerrado`): quitar sus movimientos dejaría el kardex distinto del mayor.
 * @throws DocumentoYaAnulado, MesCerrado, MesCerradoEnContabilidad.
 */
export async function exigirVigenteYAbierto(
  { cierres, periodosContables }: DependenciasDelKardex,
  operador: Operador,
  documento: DocumentoGuardado,
): Promise<void> {
  if (documento.estado === 'anulado') throw new DocumentoYaAnulado();
  const periodo = periodoDe(documento.fecha);
  if (await cierres.estaCerrado(periodo)) throw new MesCerrado(periodo);
  const contable = await periodosContables.estadoDe(operador, documento.fecha);
  if (!contable.abierta) throw new MesCerradoEnContabilidad(periodo, { definitivo: contable.definitiva });
}
