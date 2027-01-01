import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { ReciboRespaldado } from '../../../dominio/eventos.js';
import { rebajaDeLinea } from '../../../dominio/respaldo-de-recibo.js';
import type { RebajaDeCostoDto } from '../../dto/respaldo.dto.js';
import type {
  ReciboEnLaFactura,
  RepartoDeLaRebaja,
  RepositorioDeRespaldos,
  VecinosDelRespaldo,
} from '../../puertos/puertos-de-respaldo.js';

export interface DependenciasDelCosto {
  respaldos: RepositorioDeRespaldos;
  vecinosDelRespaldo: VecinosDelRespaldo;
  publicadorEventos: PublicadorEventos;
}

/** La factura ya armada con sus recibos en orden. */
export interface FacturaConSusRecibos {
  factura: DocumentoDeCompra;
  recibos: readonly DocumentoDeCompra[];
}

/** Dónde empieza cada recibo dentro de las líneas de su factura. */
export function lugaresEnLaFactura(recibos: readonly DocumentoDeCompra[]): ReciboEnLaFactura[] {
  let primeraLinea = 1;
  return recibos.map((recibo) => {
    const lugar = { reciboId: recibo.id, primeraLinea };
    primeraLinea += recibo.lineas.length;
    return lugar;
  });
}

/** Lo que se rebaja de cada línea de los recibos: el IVA acreditable de su línea en la factura. */
async function rebajasDe(respaldos: RepositorioDeRespaldos, { factura, recibos }: FacturaConSusRecibos) {
  const todas = [];
  for (const { reciboId, primeraLinea } of lugaresEnLaFactura(recibos)) {
    for (const linea of await respaldos.lineas(reciboId)) {
      const enLaFactura = factura.lineas.find(({ numero }) => numero === primeraLinea + linea.numero - 1)!;
      const { conceptoId } = enLaFactura;
      todas.push({ ...linea, reciboId, conceptoId, montoCentavos: rebajaDeLinea(enLaFactura) });
    }
  }
  return todas;
}

type Rebajas = Awaited<ReturnType<typeof rebajasDe>>;

const sumarRepartos = (a: RepartoDeLaRebaja, b: RepartoDeLaRebaja | null): RepartoDeLaRebaja => ({
  enBodegaCentavos: a.enBodegaCentavos + (b?.enBodegaCentavos ?? 0),
  yaUsadoCentavos: a.yaUsadoCentavos + (b?.yaUsadoCentavos ?? 0),
  sinRecibirCentavos: a.sinRecibirCentavos + (b?.sinRecibirCentavos ?? 0),
});

function resumenDe(rebajas: Rebajas, reparto: RepartoDeLaRebaja): RebajaDeCostoDto {
  const total = rebajas.reduce((suma, rebaja) => suma + rebaja.montoCentavos, 0);
  const { enBodegaCentavos, yaUsadoCentavos, sinRecibirCentavos } = reparto;
  return {
    total: deCentavos(total),
    enBodega: deCentavos(enBodegaCentavos),
    yaUsado: deCentavos(yaUsadoCentavos),
    sinRecibir: deCentavos(sinRecibirCentavos),
    gasto: deCentavos(total - enBodegaCentavos - yaUsadoCentavos - sinRecibirCentavos),
  };
}

/** Un solo hecho contable por factura, con las líneas de todos sus recibos. */
function eventoDe({ factura, recibos }: FacturaConSusRecibos, rebajas: Rebajas): ReciboRespaldado {
  const masAntiguo = recibos[0]!;
  return new ReciboRespaldado({
    empresaId: factura.empresaId,
    documentoId: factura.id,
    reciboId: masAntiguo.id,
    fechaDelRecibo: masAntiguo.fechaEmision,
    fecha: factura.fechaRecepcion,
    serie: factura.serie,
    numero: factura.numero,
    lineas: rebajas.map(({ conceptoId, enPuente, montoCentavos, reciboId }) => ({
      conceptoId,
      enPuente,
      ivaCentavos: montoCentavos,
      fechaDelRecibo: recibos.find(({ id }) => id === reciboId)!.fechaEmision,
    })),
  });
}

async function rebajarCadaRecibo(
  { vecinosDelRespaldo }: DependenciasDelCosto,
  operador: Operador,
  { factura, rebajas }: { factura: DocumentoDeCompra; rebajas: Rebajas },
): Promise<RepartoDeLaRebaja> {
  let reparto: RepartoDeLaRebaja = { enBodegaCentavos: 0, yaUsadoCentavos: 0, sinRecibirCentavos: 0 };
  for (const reciboId of new Set(rebajas.map((rebaja) => rebaja.reciboId))) {
    const lineas = rebajas.filter((rebaja) => rebaja.reciboId === reciboId);
    const datos = { reciboId, facturaId: factura.id, fecha: factura.fechaRecepcion, lineas };
    reparto = sumarRepartos(reparto, await vecinosDelRespaldo.rebajarInventario(operador, datos));
  }
  return reparto;
}

/** Saca el IVA acreditable del costo: avisa a quien ya lo costeó, rebaja la bodega y, al final, anota el hecho contable. */
export async function rebajarElCosto(
  dependencias: DependenciasDelCosto,
  operador: Operador,
  datos: FacturaConSusRecibos,
): Promise<RebajaDeCostoDto> {
  const { respaldos, vecinosDelRespaldo, publicadorEventos } = dependencias;
  const rebajas = await rebajasDe(respaldos, datos);
  const conRebaja = rebajas.filter((rebaja) => rebaja.montoCentavos > 0);
  const sinReparto = { enBodegaCentavos: 0, yaUsadoCentavos: 0, sinRecibirCentavos: 0 };
  if (conRebaja.length === 0) return resumenDe(rebajas, sinReparto);
  for (const reciboId of new Set(conRebaja.map((rebaja) => rebaja.reciboId))) {
    const lineaIds = conRebaja.filter((rebaja) => rebaja.reciboId === reciboId).map(({ lineaId }) => lineaId);
    await vecinosDelRespaldo.exigirCostoLibre(operador, { reciboId, lineaIds });
  }
  const reparto = await rebajarCadaRecibo(dependencias, operador, { factura: datos.factura, rebajas: conRebaja });
  await respaldos.fijarRebajas(conRebaja);
  // Contabilidad publica al final: sus candados van después de los de la línea, el artículo y la bodega.
  await publicadorEventos.publicar([eventoDe(datos, conRebaja)]);
  return resumenDe(rebajas, reparto);
}
