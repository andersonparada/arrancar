import type { AvisoDeReciboDto } from '../dto/recibo.dto.js';
import type { LineaImprimible, ReciboImprimible } from '../dto/impresion.dto.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import { NOTA_DEL_AVISO_V1 } from './texto-v1-de-la-constancia.js';

/*
 * Las palabras que la versión 2 de la constancia cambia respecto de la 1 (PL-8f): el sistema ya retiene los embargos y los
 * anticipos en el finiquito, así que la línea fija «retenga lo que ordena el juzgado» se quita y lo retenido consta en los
 * descuentos. La versión 1 queda congelada en `texto-v1-de-la-constancia.ts`. La 3 usa estas mismas palabras y agrega la
 * cuenta de los días suspendidos (`suspension-en-la-constancia.ts`).
 */

/** Lo que cada aviso de los descuentos del finiquito dice al trabajador. No se escribe «nada se adeuda»: el saldo es un dato. */
export const NOTA_DEL_AVISO_V2: Record<string, string> = {
  ...NOTA_DEL_AVISO_V1,
  embargo_activo_en_terminacion:
    'Hay una orden de embargo vigente: lo retenido consta en los descuentos de esta constancia y la terminación se informa al juzgado.',
  saldo_de_deuda_sin_cubrir: 'Queda un saldo pendiente que esta liquidación no descontó; se informa como dato.',
  limite_de_voluntarios_sobre_el_tope:
    'Los descuentos voluntarios se limitaron al tope que fija la ley para el salario.',
  comision_historia_parcial:
    'ATENCIÓN: no hay pagos de todos los meses que se promedian y no se declaró lo anterior: el promedio de las comisiones es provisional y debe revisarse.',
  comision_sin_historia:
    'ATENCIÓN: no hay comisiones anteriores para promediar: lo liquidado puede estar incompleto y debe revisarse.',
  comision_sin_historia_con_sueldo:
    'ATENCIÓN: faltan las comisiones de los meses anteriores: el promedio está incompleto y debe revisarse.',
  vacaciones_sin_historia_de_su_anio:
    'No hay pagos de todo un año de servicio pendiente: sus días se calcularon con el promedio de la fecha de fin.',
};

/** Cómo nombra la constancia lo que se debe, según la clase del descuento; redacción neutra: no reconoce deuda ni renuncia a nada. */
const objetoDelSaldo = (clase: string | undefined, linea: LineaImprimible): string => {
  if (clase === 'anticipo') return 'anticipo de salario';
  if (clase === 'deuda_con_el_patrono') return `deuda con el patrono (${linea.nombreDelConcepto})`;
  return linea.nombreDelTercero ?? linea.nombreDelConcepto;
};

const esDeUnTercero = (clase: string | undefined): boolean =>
  clase === 'prestamo_de_tercero' || clase === 'otro_voluntario';

/** Sin monto total no hay cifra que imprimir: se dice que no se conoce y que se informa al tercero. */
const NOTA_DE_MONTO_DESCONOCIDO =
  'Hay un descuento a favor de un tercero cuyo saldo no se conoce: no se descontó nada en esta liquidación y se informa al tercero que la relación terminó.' +
  ' Es una obligación con ese tercero, no con el patrono.';

const ACLARACION_DEL_TERCERO = ' Es una obligación con ese tercero, no con el patrono.';

/** Por qué quedó el saldo: el límite de ley, que no había de dónde tomarlo, la regla del aguinaldo y el Bono 14 o que la empresa lo conserva (art. 99); si la empresa ajustó el descuento por debajo del saldo, el resto sigue vigente. */
const CAUSA_DEL_SALDO: Record<string, string> = {
  limite_legal: ' No se descontó más porque la ley limita lo que se puede retener del salario.',
  sin_disponible: ' No había más disponible en esta liquidación para descontarlo.',
  sin_autorizacion_aguinaldo_bono14: ' No se descontó del aguinaldo ni del Bono 14.',
  ajustado_por_la_empresa:
    ' La empresa decidió descontar menos que el saldo; lo que falta sigue vigente y no se condona.',
  conservado_por_la_empresa:
    ' Se conserva para descontarse, en su caso, en una relación posterior conforme al art. 99 del Código de Trabajo.',
};

/**
 * La nota de un saldo que la liquidación no descontó: la cifra congelada de su línea (`pendiente_no_descontado`), la
 * clase del descuento y la causa. Nunca dice «nada se adeuda» ni «queda solvente»: el saldo es un dato.
 */
export function notaDelSaldoV2(aviso: AvisoDeReciboDto, recibo: ReciboImprimible): string {
  if (aviso.causa === 'monto_desconocido') return NOTA_DE_MONTO_DESCONOCIDO;
  const linea = recibo.lineas.find(({ descuentoProgramadoId }) => descuentoProgramadoId === aviso.detalle);
  return linea === undefined ? (NOTA_DEL_AVISO_V2['saldo_de_deuda_sin_cubrir'] ?? '') : textoDelSaldoV2(aviso, linea);
}

/** La nota de un saldo con su cifra congelada; sin cifra, la nota general. */
function textoDelSaldoV2(aviso: AvisoDeReciboDto, linea: ReciboImprimible['lineas'][number]): string {
  if (linea.pendienteNoDescontado === null) return NOTA_DEL_AVISO_V2['saldo_de_deuda_sin_cubrir'] ?? '';
  const saldo = `Q ${montoParaElPdf(aCentavos(linea.pendienteNoDescontado))}`;
  const delTercero = esDeUnTercero(aviso.clase);
  const objeto = objetoDelSaldo(aviso.clase, linea);
  const de = delTercero ? `Saldo con ${objeto}` : `Saldo de ${objeto}`;
  const causa = CAUSA_DEL_SALDO[aviso.causa ?? ''] ?? '';
  return `${de} no descontado en esta liquidación: ${saldo}.${causa}${delTercero ? ACLARACION_DEL_TERCERO : ''}`;
}

/** La base de la indemnización de quien gana comisión y cuántos de los seis meses no están en el sistema. */
function notaDeLaIndemnizacion(faltan: number): string {
  const base =
    'La indemnización, si corresponde, se calcula con los últimos seis meses, incluidas las comisiones y su día de descanso.';
  return faltan > 0 ? `${base} Faltan ${faltan} de esos meses en el sistema.` : base;
}

/** La nota de cada aviso con las palabras de la versión 2; los de saldo llevan su cifra y su causa. */
export function notaDelAvisoV2(aviso: AvisoDeReciboDto, recibo: ReciboImprimible): string | null {
  if (aviso.codigo === 'saldo_de_deuda_sin_cubrir') return notaDelSaldoV2(aviso, recibo);
  if (aviso.codigo === 'indemnizacion_con_comisiones') return notaDeLaIndemnizacion(Number(aviso.detalle ?? 0));
  return NOTA_DEL_AVISO_V2[aviso.codigo] ?? null;
}
