import type { GastoDeProduccionDelMes } from '../../../core/contratos/produccion-reportes.contratos.js';
import { columna, comoDinero, dinero, type CuerpoDeReporte, type FilaDeReporte } from './reporte.js';

export interface MesConGasto {
  /** `AAAA-MM`. */
  mes: string;
  gasto: GastoDeProduccionDelMes;
}

type Clase = GastoDeProduccionDelMes['manoDeObra'];

const columnas = [
  columna('mes', 'Mes', 'mes'),
  columna('concepto', 'Concepto'),
  dinero('gastado', 'Gastado'),
  dinero('pasado', 'Pasado a los lotes'),
  dinero('resto', 'Resto'),
  dinero('exceso', 'Pasado de más'),
  columna('aviso', 'Aviso'),
];

/** Sin nada gastado ni pasado no hay nada que comparar. */
const tieneAlgo = ({ gastado, pasado }: Clase) => gastado !== 0 || pasado !== 0;

function filaDe(mes: string, concepto: string, { gastado, pasado, enOtrosGastos }: Clase): FilaDeReporte {
  const base = { mes, concepto, gastado: comoDinero(gastado), pasado: comoDinero(pasado) };
  if (enOtrosGastos) {
    return { ...base, resto: null, exceso: null, aviso: 'No se puede comparar: el gasto está en otras cuentas.' };
  }
  const exceso = Math.max(pasado - Math.max(gastado, 0), 0);
  return {
    ...base,
    resto: comoDinero(Math.max(gastado - pasado, 0)),
    exceso: comoDinero(exceso),
    aviso: exceso > 0 ? 'Se pasó a los lotes más de lo gastado.' : null,
  };
}

function filasDelMes({ mes, gasto }: MesConGasto): FilaDeReporte[] {
  const { manoDeObra, gastosIndirectos, manoDeObraSinCuenta } = gasto;
  if (manoDeObraSinCuenta) {
    const juntos: Clase = {
      gastado: manoDeObra.gastado + gastosIndirectos.gastado,
      pasado: manoDeObra.pasado + gastosIndirectos.pasado,
      enOtrosGastos: manoDeObra.enOtrosGastos || gastosIndirectos.enOtrosGastos,
    };
    return tieneAlgo(juntos) ? [filaDe(mes, 'Mano de obra y gastos indirectos', juntos)] : [];
  }
  const clases: [string, Clase][] = [
    ['Mano de obra', manoDeObra],
    ['Gastos indirectos', gastosIndirectos],
  ];
  return clases.filter(([, clase]) => tieneAlgo(clase)).map(([concepto, clase]) => filaDe(mes, concepto, clase));
}

function notasDe(meses: readonly MesConGasto[]): string[] {
  const noDeducible = meses.reduce((suma, { gasto }) => suma + (gasto.manoDeObraNoDeducible ?? 0), 0);
  return [
    'No se puede cargar al costo de lo hecho más de lo que se gastó: cada mes se compara por separado.',
    ...(meses.some(({ gasto }) => gasto.manoDeObraSinCuenta)
      ? ['Sin una cuenta enlazada a la mano de obra de producción, se compara junto con los gastos indirectos.']
      : []),
    ...(noDeducible === 0 ? [] : [`De la mano de obra gastada, Q ${comoDinero(noDeducible)} no es deducible.`]),
  ];
}

/** El tope del mes (`PRODUCCION.md` §10.5 y §14.1, caso J): lo gastado contra lo pasado al costo de los lotes. */
export function armarTopeDelMes(meses: readonly MesConGasto[]): CuerpoDeReporte {
  return { columnas, filas: meses.flatMap(filasDelMes), totales: null, secciones: [], notas: notasDe(meses) };
}
