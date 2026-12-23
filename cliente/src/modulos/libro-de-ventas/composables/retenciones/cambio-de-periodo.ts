import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import { OPCIONES_DEL_MES, TEXTOS_DEL_MES, type FamiliaDeRetencion } from '../../textos-del-mes-de-la-retencion';
import { VENTANA_DE_PERIODO } from '../../textos-de-retenciones';
import { etiquetaDePeriodo } from '../documentos/filtros-de-documentos';
import { lineaDelMes } from './datos-de-constancias';
import {
  esIva,
  mesesDe,
  nombreDelMes,
  primerDia,
  REGLAS_DE_CLIENTES_PRIVADOS,
  type MesesDeRetencion,
} from './mes-de-la-retencion';

/** La constancia cuya fecha hay que leer: solo al cambiar el período de un IVA que la tiene. */
export const constanciaPorLeer = (retencion: RetencionRecibida, accion: string): string | null =>
  accion === 'periodo' && esIva(retencion.impuesto) ? retencion.constanciaId : null;

/** Las fechas de la retención y el mes en que hoy cuenta; sin la de la constancia mientras no se haya leído. */
export function resumenDelPeriodo(retencion: RetencionRecibida, fechaDeConstancia: string | null): string {
  if (esIva(retencion.impuesto) && fechaDeConstancia) return lineaDelMes(retencion, fechaDeConstancia);
  const factura = retencion.fechaDelDocumento ? `Factura: ${formatearFecha(retencion.fechaDelDocumento)}. ` : '';
  const verbo = esIva(retencion.impuesto) ? 'Se resta en' : 'Cuenta en';
  return `${factura}${verbo}: ${etiquetaDePeriodo(retencion.periodoDeAplicacion)}.`;
}

function familiaDe({ regla, documentoId }: RetencionRecibida): FamiliaDeRetencion {
  if (documentoId === null) return 'otra';
  if (regla === 'iva_sector_publico') return 'estado';
  return REGLAS_DE_CLIENTES_PRIVADOS.includes(regla) ? 'privados' : 'otra';
}

/** Si la factura y la constancia son de meses distintos y se escoge uno, lo que dice «Registrar constancia» de él. */
function notaDeLaOpcion({ deLaFactura, deLaConstancia, retencion }: MesesDeRetencion, mes: string): string[] {
  if (deLaFactura === null || deLaFactura === deLaConstancia) return [];
  if (mes !== deLaFactura && mes !== deLaConstancia) return [];
  const contexto = [deLaFactura, deLaConstancia];
  const nombres = {
    factura: nombreDelMes(deLaFactura, contexto),
    constancia: nombreDelMes(deLaConstancia, contexto),
  };
  const opcion = mes === deLaFactura ? 'factura' : 'constancia';
  return [OPCIONES_DEL_MES[familiaDe(retencion)][opcion](nombres)];
}

/** Las notas que comparan el mes escogido con el de la factura y el de la constancia. */
function notasDeLosDosMeses(meses: MesesDeRetencion, mes: string): string[] {
  const { deLaFactura, deLaConstancia } = meses;
  const contexto = [deLaFactura ?? deLaConstancia, deLaConstancia, mes];
  return [
    ...notaDeLaOpcion(meses, mes),
    ...(mes !== deLaFactura && mes !== deLaConstancia ? [TEXTOS_DEL_MES.otroMes(nombreDelMes(mes, contexto))] : []),
    ...(mes !== deLaConstancia ? [TEXTOS_DEL_MES.declaracionSugerida] : []),
  ];
}

/** El aviso de la cartera (CXC-6): el documento es anterior al sistema y quizá ya se acreditó. */
function notaDelSaldoInicial({ origen, fechaDelDocumento }: RetencionRecibida, mes: string): string[] {
  if (origen !== 'saldo_inicial' || !fechaDelDocumento || mes === primerDia(fechaDelDocumento)) return [];
  return [TEXTOS_DEL_MES.saldoInicial(`${fechaDelDocumento.slice(5, 7)}/${fechaDelDocumento.slice(0, 4)}`)];
}

/** El ISR retenido se descuenta en el mes de la factura. */
function notaDelIsr({ fechaDelDocumento }: RetencionRecibida, mes: string): string[] {
  if (!fechaDelDocumento || mes === primerDia(fechaDelDocumento)) return [];
  const contexto = [primerDia(fechaDelDocumento), mes];
  return [VENTANA_DE_PERIODO.isrEnOtroMes(nombreDelMes(mes, contexto))];
}

/**
 * Lo que se avisa antes de guardar al escoger un mes distinto del actual (`AAAA-MM`). Ninguna nota bloquea; sin la
 * fecha de la constancia no salen las que dependen de ella.
 */
export function notasDelCambioDePeriodo(
  retencion: RetencionRecibida,
  periodo: string,
  fechaDeConstancia: string | null,
): string[] {
  const mes = `${periodo}-01`;
  if (!periodo || mes === retencion.periodoDeAplicacion) return [];
  if (!esIva(retencion.impuesto)) return notaDelIsr(retencion, mes);
  const sinReglas = { privados: null, sectorPublico: null };
  const deLosDos = fechaDeConstancia ? notasDeLosDosMeses(mesesDe(retencion, fechaDeConstancia, sinReglas), mes) : [];
  return [...deLosDos, ...notaDelSaldoInicial(retencion, mes)];
}
