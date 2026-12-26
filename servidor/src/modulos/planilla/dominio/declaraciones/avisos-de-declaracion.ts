import { mesConAnio } from '../pagos/correccion-de-pago.js';
import type { EstadoDeDeclaracion, ResumenDelMes } from './datos-de-declaracion.js';

/** Un aviso de la declaración o del ISR: su código y un detalle sin cifras de dinero. */
export interface AvisoDeDeclaracion {
  codigo: string;
  detalle: string;
}

/** El primer día del mes anterior a `hoy` (`2026-03-15` da `2026-02-01`). */
export function mesAnteriorA(hoy: string): string {
  const [anio = 0, mes = 1] = hoy.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 2, 1)).toISOString().slice(0, 10);
}

/** El primer día del mes de una fecha. */
export function primerDiaDelMes(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}

/** Lo que conviene revisar antes de presentar la declaración del mes: afiliados sin número y planillas sin aprobar. */
export function avisosDelResumen(resumen: Pick<ResumenDelMes, 'afiliadosSinNumero' | 'planillasSinAprobar'>) {
  const avisos: AvisoDeDeclaracion[] = [];
  if (resumen.afiliadosSinNumero > 0) {
    avisos.push({ codigo: 'afiliacion_sin_numero', detalle: `${resumen.afiliadosSinNumero}` });
  }
  if (resumen.planillasSinAprobar > 0) {
    avisos.push({ codigo: 'planillas_sin_aprobar', detalle: `${resumen.planillasSinAprobar}` });
  }
  return avisos;
}

/** Preparada sin estimado porque faltaban planillas del mes: el ajuste no se muestra para no inflarlo. */
export function avisoDeCuotaMinimaIncompleta(declaracion: {
  estado: EstadoDeDeclaracion;
  ajusteEstimadoCentavos: number | null;
}): AvisoDeDeclaracion[] {
  if (declaracion.estado !== 'preparada' || declaracion.ajusteEstimadoCentavos !== null) return [];
  return [{ codigo: 'cuota_minima_sin_estimar', detalle: '' }];
}

/** Desde el día `diaDeAviso` del mes, lo del mes anterior que sigue pendiente se avisa. */
export function yaCorrespondeAvisar(hoy: string, diaDeAviso: number): boolean {
  return Number(hoy.slice(8, 10)) >= diaDeAviso;
}

/**
 * El aviso de la declaración del IGSS del mes anterior: desde el día configurado (el plazo legal es el 20), si había
 * algo que declarar y la declaración no está pagada: el plazo legal es para pagar las cuotas, así que presentada sin pagar
 * también avisa.
 */
export function avisoDeIgssPendiente(datos: {
  hoy: string;
  diaDeAviso: number;
  trabajadoresDelMesAnterior: number;
  estado: EstadoDeDeclaracion | null;
}): AvisoDeDeclaracion | null {
  const { hoy, diaDeAviso, trabajadoresDelMesAnterior, estado } = datos;
  if (trabajadoresDelMesAnterior === 0 || !yaCorrespondeAvisar(hoy, diaDeAviso)) return null;
  if (estado === 'pagada') return null;
  return { codigo: 'declaracion_igss_pendiente', detalle: mesAnteriorA(hoy) };
}

/**
 * El aviso del ISR retenido del mes anterior sin pago (C9): desde el día configurado, si ese mes retuvo algo y no tiene
 * un pago vigente. El plazo es de diez días hábiles.
 */
export function avisoDeIsrPendiente(datos: {
  hoy: string;
  diaDeAviso: number;
  retenidoCentavos: number;
  conPago: boolean;
}): AvisoDeDeclaracion | null {
  const { hoy, diaDeAviso, retenidoCentavos, conPago } = datos;
  if (retenidoCentavos <= 0 || conPago || !yaCorrespondeAvisar(hoy, diaDeAviso)) return null;
  return { codigo: 'isr_retenido_pendiente', detalle: mesAnteriorA(hoy) };
}

/**
 * El aviso de un mes con ISR ya pagado cuyo retenido cambió después (se corrigió, anuló o aprobó algo), según se haya
 * pagado de más o de menos. No se manda anular: el dinero ya salió del banco.
 */
export function avisoDeIsrConDiferencia(datos: {
  mes: string;
  retenidoCentavos: number;
  pagadoCentavos: number;
}): AvisoDeDeclaracion | null {
  if (datos.retenidoCentavos === datos.pagadoCentavos) return null;
  const sentido = datos.pagadoCentavos > datos.retenidoCentavos ? 'de_mas' : 'de_menos';
  return { codigo: `isr_pagado_${sentido}`, detalle: datos.mes };
}

/** Antes de pagar un mes: en otro se pagó de más y parte de este ISR puede ser el mismo. */
export function avisoDeIsrPagadoEnOtroMes({ mes, otroMes }: { mes: string; otroMes: string }): AvisoDeDeclaracion {
  return {
    codigo: 'isr_pagado_en_otro_mes',
    detalle:
      `Antes de pagar ${mesConAnio(mes)}, hable con su contador: por ${mesConAnio(otroMes)} se pagó de más y parte ` +
      'de este ISR puede ser el mismo. Hágalo antes de que venza el plazo.',
  };
}

/**
 * El aviso del ISR retenido de un mes cuando se cuenta por pago: hay recibos aprobados con ISR que todavía no se pagan y se
 * verán en el mes en que se paguen. Sin cifras.
 */
export function avisoDeIsrSinPagar(recibosSinPagar: number): AvisoDeDeclaracion | null {
  if (recibosSinPagar <= 0) return null;
  return {
    codigo: 'isr_con_recibos_sin_pagar',
    detalle: 'Hay recibos aprobados con ISR que todavía no se pagan; se verán en el mes en que se paguen.',
  };
}

/** El aviso de haber pagado el ISR de un mes que todavía no termina (la empresa eligió `avisar`). */
export function avisoDeIsrAntesDelCierre(mes: string): AvisoDeDeclaracion {
  return {
    codigo: 'isr_pagado_antes_del_cierre',
    detalle: `El mes ${mes} todavía no termina: lo que se retenga después de este pago quedará sin enterar.`,
  };
}

/** El mes no ha terminado y la empresa no deja pagarlo todavía: la pantalla no ofrece el pago. */
export const AVISO_DE_ISR_SIN_PODER_PAGAR: AvisoDeDeclaracion = {
  codigo: 'isr_mes_sin_terminar',
  detalle: 'Ese mes todavía no termina: el ISR retenido se paga a partir del mes siguiente.',
};

/** La nota de quien no ve las cifras porque solo ve una parte de la empresa. */
export function avisoDeAlcanceParcial(): AvisoDeDeclaracion {
  return {
    codigo: 'declaraciones_con_alcance_parcial',
    detalle:
      'Usted ve solo una parte de la empresa; las cifras de la declaración son de toda la empresa y no se muestran.',
  };
}

const AVISOS_CON_CONTEO = new Set(['afiliacion_sin_numero', 'planillas_sin_aprobar']);

/** El aviso sin su conteo; el detalle que es un mes o una frase se conserva. */
export function sinConteos(aviso: AvisoDeDeclaracion): AvisoDeDeclaracion {
  return AVISOS_CON_CONTEO.has(aviso.codigo) ? { ...aviso, detalle: '' } : aviso;
}
