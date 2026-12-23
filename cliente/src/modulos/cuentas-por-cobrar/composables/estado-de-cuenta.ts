import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DocumentoPorCobrar } from '../servicios/tipos';

/** Los totales del estado de cuenta, en texto con dos decimales. */
export interface TotalesDelEstadoDeCuenta {
  /** Lo que falta cobrar de los cargos vigentes. */
  porCobrar: string;
  /** Lo que falta cobrar de los cargos cuyo plazo ya pasó. */
  vencido: string;
  /** Lo que les queda libre a las notas a favor del cliente, sin aplicar a cargos. */
  notasSinAplicar: string;
  cargosConSaldo: number;
}

const centavosDe = (texto: string): number => aCentavos(texto) ?? 0;

/** Suma lo que el servidor ya calculó (saldos y vencidos); no calcula reglas. Solo cuenta lo vigente. */
export function totalesDelEstadoDeCuenta(documentos: readonly DocumentoPorCobrar[]): TotalesDelEstadoDeCuenta {
  const vigentes = documentos.filter(({ estado }) => estado === 'vigente');
  const cargos = vigentes.filter(({ clase }) => clase === 'cargo');
  const sumar = (lista: readonly DocumentoPorCobrar[]) =>
    centavosATexto(lista.reduce((suma, { saldo }) => suma + centavosDe(saldo), 0));
  return {
    porCobrar: sumar(cargos),
    vencido: sumar(cargos.filter(({ vencido }) => vencido)),
    notasSinAplicar: sumar(vigentes.filter(({ clase }) => clase === 'abono')),
    cargosConSaldo: cargos.filter(({ saldo }) => centavosDe(saldo) > 0).length,
  };
}

/**
 * Los totales solo valen si se ven todos los documentos del cliente: con más de una página serían una suma parcial.
 * Devuelve `null` si faltan documentos por traer.
 */
export function totalesSiEstaCompleto(
  documentos: readonly DocumentoPorCobrar[],
  total: number,
): TotalesDelEstadoDeCuenta | null {
  return documentos.length >= total ? totalesDelEstadoDeCuenta(documentos) : null;
}

/** Estado de la lista que decide si los totales se pueden mostrar. */
export interface ResultadoParaTotales {
  cargando: boolean;
  fallo: boolean;
  /** Si los documentos que hay se pidieron sin filtros. */
  resultadoSinFiltros: boolean;
  documentos: readonly DocumentoPorCobrar[];
  total: number;
}

/** Totales solo si la lista terminó de cargar sin fallar, con documentos pedidos sin filtros y completos. */
export function totalesDelResultado(r: ResultadoParaTotales): TotalesDelEstadoDeCuenta | null {
  if (r.cargando || r.fallo || !r.resultadoSinFiltros) return null;
  return totalesSiEstaCompleto(r.documentos, r.total);
}

export function detallesDeTotales(totales: TotalesDelEstadoDeCuenta): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Por cobrar', valor: formatearMonto(totales.porCobrar) },
    { etiqueta: 'Vencido', valor: formatearMonto(totales.vencido) },
    { etiqueta: 'Notas a favor sin aplicar', valor: formatearMonto(totales.notasSinAplicar) },
  ];
}

/** El aviso cuando hay más documentos que los que caben en la pantalla. */
export const AVISO_DE_TOTALES_PARCIALES =
  'Hay más documentos de los que caben en esta pantalla: los totales no se muestran para no dar una suma incompleta. Use los filtros para acotar.';

/** Si queda algo de saldo inicial por cobrar, que se puede dar por cobrado con la cuenta de apertura. */
export const hayCargosDeApertura = (documentos: readonly DocumentoPorCobrar[]): boolean =>
  documentos.some(
    ({ origen, clase, estado, saldo }) =>
      origen === 'saldo_inicial' && clase === 'cargo' && estado === 'vigente' && centavosDe(saldo) > 0,
  );
