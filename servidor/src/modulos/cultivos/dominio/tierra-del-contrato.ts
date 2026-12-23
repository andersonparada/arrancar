/**
 * Qué tierra de una siembra es de un contrato, con las divisiones que cubre por incluir completo su terreno
 * (`diseno-centros-de-costo.md` §5.3). Parcelas resuelve qué contrato manda en cada parcela y cada día.
 */
import { nombrarConResto } from '../../core/compartido/dominio/nombrar-con-resto.js';
import type { ContratoDeRenta, DivisionDeContrato } from '../../core/contratos/parcelas.contratos.js';

type TierraDeContrato = Pick<ContratoDeRenta, 'parcelaIds' | 'divisiones'>;

/** Si alguna de las parcelas está en el contrato o es división de una suya. */
export function tieneTierraDe(contrato: TierraDeContrato, parcelas: readonly string[]): boolean {
  return parcelas.some(
    (parcela) => contrato.parcelaIds.includes(parcela) || contrato.divisiones.some((d) => d.parcelaId === parcela),
  );
}

/** Si el contrato es el que manda en la parcela ese día. */
export function mandaEl(contrato: Pick<ContratoDeRenta, 'cubiertas'>, parcelaId: string, fecha: string): boolean {
  return contrato.cubiertas.some(
    (tramo) => tramo.parcelaId === parcelaId && tramo.desde <= fecha && (tramo.hasta === null || tramo.hasta >= fecha),
  );
}

/** Si el contrato manda en la parcela algún día del rango; sin extremo, sin límite por ese lado. */
export function mandaEnElRango(
  contrato: Pick<ContratoDeRenta, 'cubiertas'>,
  parcelaId: string,
  { desde, hasta }: { desde: string | null; hasta: string | null },
): boolean {
  return contrato.cubiertas.some(
    (tramo) =>
      tramo.parcelaId === parcelaId &&
      (hasta === null || tramo.desde <= hasta) &&
      (tramo.hasta === null || desde === null || tramo.hasta >= desde),
  );
}

/**
 * El aviso de anotar renta donde ese mes rige otro contrato: la tierra de la siembra que es de este contrato (por
 * escrito o por ser división) y en la que no manda ningún día del mes. No impide anotarla.
 */
export function avisosDeLotesConOtroContrato(
  contrato: TierraDeContrato & Pick<ContratoDeRenta, 'cubiertas' | 'numero'>,
  parcelas: readonly string[],
  mes: string,
): Array<{ codigo: 'lote_con_otro_contrato'; mensaje: string }> {
  const delMes = { desde: mes, hasta: `${mes.slice(0, 7)}-31` };
  const ajenas = parcelas.filter((id) => tieneTierraDe(contrato, [id]) && !mandaEnElRango(contrato, id, delMes));
  if (ajenas.length === 0) return [];
  const nombres = ajenas.map((id) => contrato.divisiones.find((d) => d.parcelaId === id)?.nombre ?? 'una parcela');
  const mensaje = `En ${nombrarConResto(nombres)} ese mes manda otro contrato: revise que esta renta sea del contrato ${contrato.numero}.`;
  return [{ codigo: 'lote_con_otro_contrato', mensaje }];
}

const centesimas = (superficie: string): number => Math.round(Number(superficie) * 100);

/** Si las divisiones no llenan su madre medida (con una centésima de redondeo por cada una). */
function quedaSinDividir(hijas: readonly DivisionDeContrato[]): boolean {
  const madre = hijas[0]?.madreSuperficieUtilM2 ?? null;
  if (madre === null) return false;
  const repartida = hijas.reduce((suma, hija) => suma + centesimas(hija.superficieUtilM2 ?? '0'), 0);
  return centesimas(madre) - repartida > hijas.length;
}

/**
 * Si las parcelas ocupadas se llevan toda la tierra del contrato: cada parcela suya está entre ellas, o lo están todas
 * sus divisiones activas y no le queda superficie sin dividir.
 */
export function ocupaTodoElContrato(contrato: TierraDeContrato, ocupadas: ReadonlySet<string>): boolean {
  const ocupada = (parcelaId: string): boolean => {
    if (ocupadas.has(parcelaId)) return true;
    const hijas = contrato.divisiones.filter((d) => d.madreId === parcelaId && d.activa);
    return hijas.length > 0 && hijas.every((hija) => ocupada(hija.parcelaId)) && !quedaSinDividir(hijas);
  };
  return contrato.parcelaIds.every(ocupada);
}
