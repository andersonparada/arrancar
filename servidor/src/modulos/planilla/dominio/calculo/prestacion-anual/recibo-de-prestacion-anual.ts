import { basesDe } from '../bases.js';
import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { conLaDisputaMedida } from '../disputa-de-embargos.js';
import { calcularEmbargos } from '../embargos.js';
import { cotizaElFiniquito, type DatosDeCuotasDeFiniquito } from '../finiquito/cuotas-de-finiquito.js';
import { contextoDelFiniquito } from '../finiquito/lineas-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito } from '../finiquito/tipos-de-descuentos.js';
import type { AvisoDeRecibo, LineaCalculada, ReciboCalculado } from '../salida.js';
import { totalesDe } from '../totales.js';
import { esEmbargo } from '../../datos-de-descuento.js';

export interface DatosDelReciboDePrestacionAnual {
  /** La única línea de ingreso: lo que falta pagar del período. */
  linea: LineaCalculada;
  cuotas: DatosDeCuotasDeFiniquito;
  /** Lo que mide los embargos de la persona a la fecha de pago; sin ello no se retiene nada. */
  descuentos?: DatosDeDescuentosDelFiniquito | undefined;
  avisos: readonly AvisoDeRecibo[];
}

/**
 * De lo programado, solo el embargo cuya orden alcanza el aguinaldo y el Bono 14: ni cuotas, ni préstamos, ni anticipos.
 * El que no los alcanza no se menciona: no es una orden incumplida.
 */
const embargosQueAlcanzan = (datos: DatosDeDescuentosDelFiniquito): DatosDeDescuentosDelFiniquito => ({
  ...datos,
  descuentos: datos.descuentos.filter((d) => esEmbargo(d.clase) && d.alcanzaAguinaldoYBono14),
});

/** Cada embargo se mide como en una planilla (su cuota o su porcentaje), no como en una liquidación. */
function retenerEmbargos(linea: LineaCalculada, datos: DatosDeDescuentosDelFiniquito) {
  const lineas = [linea];
  const contexto: ContextoDeEmbargos = {
    ...contextoDelFiniquito(embargosQueAlcanzan(datos), lineas),
    enLaLiquidacion: false,
  };
  const margen = { lineas, disponible: linea.monto, retenido: 0, noSuperaElMinimo: datos.noSuperaElMinimo };
  const { lineas: retenidas, avisos } = calcularEmbargos(contexto, { margen });
  return { lineas: conLaDisputaMedida(contexto, { margen, lineas: [linea, ...retenidas] }), avisos };
}

/**
 * El recibo de la planilla de Bono 14 (PL-20c): la prestación y los embargos que la alcanzan. No paga días, no cotiza nada
 * (su línea no afecta la seguridad social) y guarda si la persona cotiza, como está en su ficha.
 */
export function reciboDePrestacionAnual(datos: DatosDelReciboDePrestacionAnual): ReciboCalculado {
  const { linea, cuotas, descuentos, avisos } = datos;
  const retenido = descuentos ? retenerEmbargos(linea, descuentos) : { lineas: [linea], avisos: [] };
  return {
    diasPagados: '0.00',
    diasLaborados: '0.00',
    afiliadoIgss: cuotas.afiliadoIgss,
    cotizaIgss: cotizaElFiniquito(cuotas),
    sinDocumento: false,
    bases: basesDe(retenido.lineas),
    ...totalesDe(retenido.lineas),
    lineas: retenido.lineas,
    avisos: [...avisos, ...retenido.avisos],
  };
}
