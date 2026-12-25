import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { quedoDeUnaVentaAnulada } from '../../../dominio/anulacion-de-reclasificacion.js';
import {
  DocumentoYaAnulado,
  MesCerrado,
  MesCerradoDeLoOrdenado,
  MesCerradoEnContabilidad,
} from '../../../dominio/errores-de-kardex.js';
import type { DependenciasDelKardex } from '../../kardex/dependencias-del-kardex.js';
import { periodoDe } from '../../kardex/registrador-de-documento.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';

/**
 * Lo que se anula está vigente y su mes abierto. El mes cerrado en Contabilidad se trata como el cerrado en Inventarios
 * (mismo código, `mes_cerrado`): quitar sus movimientos dejaría el kardex distinto del mayor. La salida que se ofrece
 * cambia si el documento lo ordenó otro módulo (no lo que dejó una venta anulada, que se corrige desde Inventarios).
 * @throws DocumentoYaAnulado, MesCerrado, MesCerradoEnContabilidad, MesCerradoDeLoOrdenado.
 */
export async function exigirVigenteYAbierto(
  { cierres, periodosContables }: DependenciasDelKardex,
  operador: Operador,
  documento: DocumentoGuardado,
): Promise<void> {
  if (documento.estado === 'anulado') throw new DocumentoYaAnulado();
  const periodo = periodoDe(documento.fecha);
  const inventario = await cierres.estaCerrado(periodo);
  const contable = await periodosContables.estadoDe(operador, documento.fecha);
  if (!inventario && contable.abierta) return;
  if (documento.moduloDeOrigen && !quedoDeUnaVentaAnulada(documento)) {
    const cierre = { inventario, contabilidad: !contable.abierta, definitivo: contable.definitiva };
    throw new MesCerradoDeLoOrdenado(periodo, cierre);
  }
  if (inventario) throw new MesCerrado(periodo);
  throw new MesCerradoEnContabilidad(periodo, { definitivo: contable.definitiva });
}
