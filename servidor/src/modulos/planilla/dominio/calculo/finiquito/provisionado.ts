import type { PrestacionDeFiniquito } from './tipos.js';

/** Una línea de recibo que mueve la provisión de una prestación: la provisión que suma o lo que la cancela (C2). */
export interface LineaDeProvision {
  concepto: PrestacionDeFiniquito;
  efecto: 'suma' | 'cancela';
  /** Centavos, siempre positivo. */
  monto: number;
  /** El último día del recibo, para recortar por la cadena de antigüedad. */
  hasta: string;
}

type Provisionado = Record<PrestacionDeFiniquito, number>;

/** Las naturalezas que mueven una provisión y a qué prestación (§23.4, C2): gozar o compensar vacaciones cancela la suya. */
export const MOVIMIENTO_DE_PROVISION: Readonly<Record<string, Pick<LineaDeProvision, 'concepto' | 'efecto'>>> = {
  provision_aguinaldo: { concepto: 'aguinaldo', efecto: 'suma' },
  provision_bono_14: { concepto: 'bono_14', efecto: 'suma' },
  provision_vacaciones: { concepto: 'vacaciones', efecto: 'suma' },
  aguinaldo: { concepto: 'aguinaldo', efecto: 'cancela' },
  bono_14: { concepto: 'bono_14', efecto: 'cancela' },
  vacaciones_gozadas: { concepto: 'vacaciones', efecto: 'cancela' },
  vacaciones_compensadas: { concepto: 'vacaciones', efecto: 'cancela' },
};

/**
 * Lo provisionado de cada prestación en la cadena de antigüedad (§23.4, §26.7): lo provisionado al corte del saldo inicial
 * (solo si el saldo entra a la cadena) más las provisiones de los recibos desde `desde`, menos lo que cada una cancela.
 * Una relación anterior ya finiquitada queda fuera porque su antigüedad termina antes de `desde`. Nunca baja de cero.
 */
export function provisionadoDeLaCadena(datos: {
  lineas: readonly LineaDeProvision[];
  desde: string;
  alCorte?: Provisionado | undefined;
}): Provisionado {
  const total: Provisionado = { aguinaldo: 0, bono_14: 0, vacaciones: 0, ...datos.alCorte };
  for (const { concepto, efecto, monto, hasta } of datos.lineas) {
    if (hasta < datos.desde) continue;
    total[concepto] += efecto === 'suma' ? monto : -monto;
  }
  return {
    aguinaldo: Math.max(total.aguinaldo, 0),
    bono_14: Math.max(total.bono_14, 0),
    vacaciones: Math.max(total.vacaciones, 0),
  };
}
