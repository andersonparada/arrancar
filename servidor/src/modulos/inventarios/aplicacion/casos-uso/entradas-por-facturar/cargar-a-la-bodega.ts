import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { EntradaPorFacturarRegistrada } from '../../../dominio/eventos-por-facturar.js';
import type { PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import { comunes } from '../../kardex/eventos-del-kardex.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import type { ArticuloParaMovimiento } from '../../puertos/catalogos-del-kardex.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';
import type { LineaEstimada } from './estimador-de-renglones.js';

export interface EntradaPorCargar {
  plan: PlanDeDocumento;
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
  /** En el mismo orden que los renglones del plan; todas con estimación. */
  lineas: readonly LineaEstimada[];
  /** La entrada ya anotada a la que ahora se le completa el precio. */
  documento?: DocumentoGuardado;
}

/** Con precio en todas sus líneas, la entrada llega al kardex, guarda su estimación y publica su evento. */
export async function cargarALaBodega(
  dependencias: DependenciasDeEntradasPorFacturar,
  operador: Operador,
  { plan, articulos, lineas, documento: existente }: EntradaPorCargar,
): Promise<string> {
  const registrador = new RegistradorDeDocumento(dependencias);
  const registro = await registrador.registrar(operador, { plan, articulos, documento: existente });
  const { documento, movimientos, nuevos } = registro;
  const estimaciones = nuevos.map((m, indice) => ({ ...lineas[indice]!.estimacion!, movimientoId: m.id }));
  await dependencias.entradas.agregarEstimaciones(estimaciones);
  const datos = { empresaId: operador.empresaId, documento, movimientos, articulos };
  await dependencias.publicadorEventos.publicar([
    new EntradaPorFacturarRegistrada({ ...comunes(datos), proveedorId: documento.proveedorId! }),
    ...registro.eventosDeRecalculo,
  ]);
  return documento.id;
}
