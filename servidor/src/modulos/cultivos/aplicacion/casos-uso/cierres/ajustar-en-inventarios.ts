import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AjusteDeRenglon } from '../../../dominio/liquidacion-del-cierre.js';
import type { PoliticaDelCostoEnEvento } from '../../../../core/contratos/inventarios-costos.contratos.js';
import type { RepartoDeAjusteDeCosto } from '../../../../core/contratos/inventarios-produccion.contratos.js';
import type { AjusteHecho, AjustePedido, InventarioParaCerrar } from '../../puertos/cierres.js';

/** Lo que Inventarios dejó al ajustar: los documentos (el costo adicional y la rebaja, si hubo) y a dónde fue el valor. */
export interface AjusteEnInventarios extends PoliticaDelCostoEnEvento {
  repartos: Array<RepartoDeAjusteDeCosto & { documentoId: string }>;
  documentoAdicionalId: string | null;
  documentoDeRebajaId: string | null;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
}

type Grupo = { cierreId: string; fecha: string; ajustes: readonly AjusteDeRenglon[] };

function pedidoDe({ cierreId, fecha, ajustes }: Grupo): AjustePedido {
  const unicos = (valores: string[]) => [...new Set(valores)];
  return {
    ...{ cierreId, fecha },
    documentosDeEntrada: unicos(ajustes.map((a) => a.renglon.documentoDeInventarioId)),
    cosechas: unicos(ajustes.map((a) => a.renglon.cosechaId)),
    partes: ajustes.map((a) => ({ movimientoDeEntradaId: a.renglon.movimientoId, montoCentavos: a.ajusteCentavos })),
  };
}

async function ajustarGrupo(inventario: InventarioParaCerrar, operador: Operador, grupo: Grupo) {
  return grupo.ajustes.length === 0 ? null : inventario.ajustar(operador, pedidoDe(grupo));
}

/**
 * Pide a Inventarios el ajuste del costo de las entradas de la cosecha: un costo adicional con lo que sube y una rebaja
 * con lo que baja, cada uno con las partes que calculó la liquidación (por valor de referencia). Los renglones sin ajuste
 * y los subproductos no se mandan.
 */
export async function ajustarEnInventarios(
  inventario: InventarioParaCerrar,
  operador: Operador,
  entrada: Grupo,
): Promise<AjusteEnInventarios> {
  const { ajustes, ...base } = entrada;
  const adicional = await ajustarGrupo(inventario, operador, {
    ...base,
    ajustes: ajustes.filter((a) => a.ajusteCentavos > 0),
  });
  const rebaja = await ajustarGrupo(inventario, operador, {
    ...base,
    ajustes: ajustes.filter((a) => a.ajusteCentavos < 0),
  });
  const hechos = [adicional, rebaja].filter((hecho) => hecho !== null);
  return {
    documentoAdicionalId: adicional?.documentoId ?? null,
    documentoDeRebajaId: rebaja?.documentoId ?? null,
    ...sumarHechos(hechos),
  };
}

function sumarHechos(hechos: readonly AjusteHecho[]) {
  return {
    absorbidoCentavos: hechos.reduce((suma, hecho) => suma + hecho.absorbidoCentavos, 0),
    aResultadosCentavos: hechos.reduce((suma, hecho) => suma + hecho.aResultadosCentavos, 0),
    repartos: hechos.flatMap((hecho) => hecho.repartos.map((r) => ({ ...r, documentoId: hecho.documentoId }))),
    ajusteDeLoSalido: hechos[0]?.ajusteDeLoSalido ?? null,
    ajusteDeLoProducido: hechos[0]?.ajusteDeLoProducido ?? null,
    obrasEnUso: [...new Set(hechos.flatMap((hecho) => hecho.obrasEnUso ?? []))],
  };
}
