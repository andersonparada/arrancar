import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { ConceptoDeCalculo, NovedadDeCalculo } from '../entrada.js';
import { basesDe } from '../bases.js';
import { lineaDe } from '../lineas.js';
import type { AvisoDeRecibo, LineaCalculada, ReciboCalculado } from '../salida.js';
import { totalesDe } from '../totales.js';
import { centavosDeTexto } from '../dinero.js';
import { aEntero } from '../fraccion.js';
import type { ComputoDeFiniquito } from './tipos.js';

/** El concepto de sistema que paga cada prestación del finiquito. */
const CLAVE_DEL_CONCEPTO = {
  aguinaldo: 'aguinaldo',
  bono_14: 'bono_14',
  vacaciones: 'vacaciones_compensadas',
} as const;

export const claveDeConcepto = (computo: ComputoDeFiniquito): string => CLAVE_DEL_CONCEPTO[computo.prestacion];

/** La línea de un cómputo con monto: los días, el salario o promedio usado y la suma de la ventana. */
export function lineaDeComputo(computo: ComputoDeFiniquito, concepto: ConceptoDeCalculo): LineaCalculada {
  return lineaDe(concepto, {
    monto: computo.monto,
    origen: 'sistema',
    cantidad: computo.diasComputados,
    valor: deCentavos(computo.salarioUsado),
    base: computo.baseDeLaVentana,
    periodoDePrestacion: computo.periodoDePrestacion,
  });
}

/** Una novedad de monto del usuario (p. ej. «bono de fin de temporada») como línea del finiquito. */
export function lineaDeNovedadDeMonto(novedad: NovedadDeCalculo, concepto: ConceptoDeCalculo): LineaCalculada {
  return lineaDe(concepto, {
    monto: aEntero(centavosDeTexto(novedad.monto ?? '0')),
    origen: 'novedad',
    novedadId: novedad.id,
    periodoDePrestacion: novedad.periodoDePrestacion,
  });
}

/** Lo que el recibo guarda de la persona. */
export interface DatosDelReciboDeFiniquito {
  afiliadoIgss: boolean;
  lineas: readonly LineaCalculada[];
  avisos: readonly AvisoDeRecibo[];
}

/**
 * El recibo de un finiquito: sus líneas, bases y totales. No paga días ni lleva cuotas, bonificación ni provisiones: la
 * relación terminó y estas líneas cancelan las provisiones (§23.4.3).
 */
export function reciboDeFiniquito({ afiliadoIgss, lineas, avisos }: DatosDelReciboDeFiniquito): ReciboCalculado {
  const lista = [...lineas];
  return {
    diasPagados: '0.00',
    diasLaborados: '0.00',
    afiliadoIgss,
    cotizaIgss: afiliadoIgss,
    sinDocumento: false,
    bases: basesDe(lista),
    ...totalesDe(lista),
    lineas: lista,
    avisos: [...avisos],
  };
}
