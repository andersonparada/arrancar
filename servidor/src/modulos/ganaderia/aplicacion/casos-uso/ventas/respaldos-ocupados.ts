import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { idsDelRespaldo, type Respaldo } from '../../../dominio/mismo-respaldo.js';
import type { ModuloDeDocumentoDeVenta } from '../../../dominio/tipos-de-salida.js';
import type { RespaldoUsado } from '../../puertos/repositorio-de-salidas.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';

interface Consulta {
  /** La venta de ganado que se está ligando: lo suyo no cuenta. */
  ventaId: string;
  candidato?: Respaldo & { modulo: ModuloDeDocumentoDeVenta };
}

/** De un grupo de documentos, los ids de ventas de Ventas y cobros y los de facturas. */
function porPedir(respaldos: readonly (Respaldo & { modulo: ModuloDeDocumentoDeVenta })[]) {
  const ventaIds = respaldos.filter((r) => r.modulo === 'cuentas-por-cobrar').map((r) => r.documentoId);
  const facturaIds = respaldos.flatMap((r) => (r.modulo === 'libro-de-ventas' ? r.documentoId : (r.facturaId ?? [])));
  return { ventaIds, facturaIds };
}

/**
 * Lo que ya respalda otras ventas de ganado, con la venta y su factura como un mismo respaldo: se mira al ligar y no al
 * guardar la liga, porque la factura de una venta se puede registrar después.
 */
export async function respaldosOcupados(
  { repositorio, documentosDeVenta }: DependenciasDeVentas,
  operador: Operador,
  { ventaId, candidato }: Consulta,
): Promise<{ usados: (RespaldoUsado & { ids: Set<string> })[]; delCandidato: Set<string> }> {
  const otros = (await repositorio.respaldosUsados()).filter((usado) => usado.ventaId !== ventaId);
  const pares =
    otros.length === 0
      ? []
      : await documentosDeVenta.facturasDe(operador, porPedir(candidato ? [...otros, candidato] : otros));
  return {
    usados: otros.map((usado) => ({ ...usado, ids: idsDelRespaldo(usado, pares) })),
    delCandidato: candidato ? idsDelRespaldo(candidato, pares) : new Set(),
  };
}
