/** DET-5B: los casos del dictamen laboral. Sueldo más comisión (A) y solo comisión (B), en centavos. */
import { sumarDias } from '../../periodos-de-planilla.js';
import type { EntradaDeFiniquito, ReciboHistorico } from './tipos.js';
import { sumarMeses } from './fechas.js';

/** El total del mes (sueldo, comisión y sexta parte) en jul-dic 2025, ene-jun 2026 y jul-dic 2026. */
export const A = { sueldo: 400_000, totales: [750_000, 610_000, 680_000] };
export const B = { sueldo: 0, totales: [700_000, 560_000, 630_000] };

const SEMESTRES = ['2025-07-01', '2026-01-01', '2026-07-01'];

/** Un recibo por mes; `conComision` en falso es la misma plata sin que nada sea comisión. */
export function meses({ sueldo, totales }: typeof A, conComision = true): ReciboHistorico[] {
  return SEMESTRES.flatMap((inicio, semestre) =>
    Array.from({ length: 6 }, (_, i) => {
      const desde = sumarMeses(inicio, i);
      const total = totales[semestre]!;
      const base = { desde, hasta: sumarDias(sumarMeses(desde, 1), -1), baseOrdinaria: total, baseVacaciones: total };
      return conComision ? { ...base, comision: total - sueldo } : base;
    }),
  );
}

/** Ingresó el 1 de julio de 2025 y sale el 31 de diciembre de 2026, con el aguinaldo dic-nov ya pagado. */
export function finiquito(persona: typeof A, cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito {
  const sueldo = persona.sueldo === 0 ? null : persona.sueldo;
  return {
    fechaDeFin: '2026-12-31',
    antiguedadDesde: '2025-07-01',
    prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
    salarioMensualVigente: sueldo,
    salariosPorFecha: [],
    soloComision: sueldo === null,
    historial: meses(persona),
    pagos: [{ prestacion: 'aguinaldo', periodo: '2025-12-01', monto: 10_000_000, hasta: '2026-12-15' }],
    goces: [],
    provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
    configuracion: {
      baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
      periodoAnterior: 'ventana_o_historial',
      divisorAnual: 365,
      mesesDelPromedioDeVacaciones: 12,
    },
    cifras: {
      aguinaldoPct: '100.0000',
      bono14Pct: '100.0000',
      vacacionesDiasPorAnio: '15.0000',
      periodosAnterioresMaximos: '2.0000',
    },
    ...cambios,
  };
}
