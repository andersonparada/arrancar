/**
 * La factura cuyo IVA es de un mes y la que vale ante la SAT, de otro: la certificada tarde o la que sustituyó a la
 * rechazada. Sus líneas informativas van fuera de los totales, en el libro y en la conciliación de los dos meses.
 */
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';

export interface FacturaDeOtroMes {
  /** `AAAA-MM-01`, el mes del impuesto. */
  periodo: string;
  serie: string | null;
  numero: string;
  fechaEmision: string;
  iva: number;
  sustituta: {
    serie: string;
    numero: string;
    autorizacion: string;
    fecha: string;
    /** Aparece vigente en lo importado de la SAT: sin verlo no se afirma que esté allá. */
    enLaSat: boolean;
  } | null;
}

const fecha = (iso: string) => iso.split('-').reverse().join('/');
const mes = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const quetzales = (centavos: number) => `Q${deCentavos(centavos)}`;
const numeroDe = ({ serie, numero }: { serie: string | null; numero: string }) =>
  serie ? `${serie}-${numero}` : numero;

const esDelImpuesto = (factura: FacturaDeOtroMes, periodo: string) => factura.periodo === periodo;

/** La línea que el libro del `periodo` (`AAAA-MM-01`) lleva aparte. */
export function notaDelLibro(factura: FacturaDeOtroMes, periodo: string): string {
  const { sustituta, iva } = factura;
  const original = `${numeroDe(factura)} del ${fecha(factura.fechaEmision)}`;
  if (!sustituta) {
    return esDelImpuesto(factura, periodo)
      ? `La factura ${original} cuenta en este mes: su IVA (${quetzales(iva)}) es del mes de la entrega.`
      : `Factura ${original}: su IVA (${quetzales(iva)}) es de ${mes(factura.periodo)} y se declara allí; no se suma en este mes.`;
  }
  const nueva = `${numeroDe(sustituta)} del ${fecha(sustituta.fecha)}, autorización ${sustituta.autorizacion}`;
  return esDelImpuesto(factura, periodo)
    ? `La factura ${original} fue rechazada por la SAT y sustituida por ${nueva}. Su IVA (${quetzales(iva)}) se queda en este mes.`
    : `Factura ${nueva}: sustituye a la rechazada ${original}. Su IVA (${quetzales(iva)}) es de ${mes(factura.periodo)}; no se suma en este mes.`;
}

/** De la sustituta que no se ha visto en la SAT solo se dice lo que se anotó. */
function notaSinVerificar(factura: FacturaDeOtroMes, sustituta: { serie: string; numero: string; fecha: string }) {
  return `La factura ${numeroDe(factura)} fue rechazada por la SAT y la sustituta ${numeroDe(sustituta)}, anotada en ${mes(sustituta.fecha)}, no aparece vigente en lo importado de la SAT: verifíquela.`;
}

/** Lo que explica la diferencia con la SAT en la conciliación del `periodo`. */
export function notaDelCuadre(factura: FacturaDeOtroMes, periodo: string): string {
  const { sustituta } = factura;
  if (sustituta && !sustituta.enLaSat) return notaSinVerificar(factura, sustituta);
  const vigente = sustituta ?? { ...factura, fecha: factura.fechaEmision };
  const iva = quetzales(factura.iva);
  if (!esDelImpuesto(factura, periodo)) {
    return `Sobra IVA ${iva} en la SAT: la factura ${numeroDe(vigente)} es de una venta cuyo IVA ya se declaró en ${mes(factura.periodo)}.`;
  }
  return sustituta
    ? `Falta IVA ${iva} en la SAT: la factura ${numeroDe(factura)} fue rechazada; la sustituta salió en ${mes(vigente.fecha)}.`
    : `Falta IVA ${iva} en la SAT de este mes: la factura ${numeroDe(factura)} salió en ${mes(vigente.fecha)}.`;
}
