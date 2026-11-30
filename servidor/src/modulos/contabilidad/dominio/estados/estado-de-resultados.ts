import { NOMBRES_DE_RUBRO, type Rubro } from '../rubros.js';
import { seccionDe, sumaDelRubro, type FilaDeEstado, type SaldoDeRubro, type SeccionDeEstado } from './estado.js';

export interface EstadoDeResultados {
  secciones: SeccionDeEstado[];
  /** Utilidad bruta, de operación, antes del ISR y neta (siempre las cuatro, en ese orden). */
  utilidades: FilaDeEstado[];
}

interface DefinicionDeSeccion {
  clave: string;
  nombre: string;
  rubros: readonly Rubro[];
  /** La utilidad que se acumula al cerrar esta sección, si la hay. */
  utilidad?: { clave: string; nombre: string };
}

const SECCIONES: readonly DefinicionDeSeccion[] = [
  { clave: 'ingresos', nombre: 'Ingresos', rubros: ['ingresos_ordinarios'] },
  {
    clave: 'costos',
    nombre: 'Costos',
    rubros: ['costo_de_ventas', 'costo_de_produccion'],
    utilidad: { clave: 'utilidad_bruta', nombre: 'Utilidad bruta' },
  },
  {
    clave: 'gastos_de_operacion',
    nombre: 'Gastos de operación',
    rubros: ['gastos_de_venta', 'gastos_de_administracion'],
    utilidad: { clave: 'utilidad_de_operacion', nombre: 'Utilidad de operación' },
  },
  {
    clave: 'otros',
    nombre: 'Otros ingresos y gastos',
    rubros: [
      'otros_ingresos',
      'otros_gastos',
      'cambio_en_valor_razonable_de_activos_biologicos',
      'ingresos_financieros',
      'gastos_financieros',
      'diferencial_cambiario',
    ],
    utilidad: { clave: 'utilidad_antes_del_isr', nombre: 'Utilidad antes del ISR' },
  },
  {
    clave: 'impuesto',
    nombre: 'Impuesto sobre la renta',
    rubros: ['impuesto_sobre_la_renta'],
    utilidad: { clave: 'utilidad_neta', nombre: 'Utilidad neta del período' },
  },
];

/**
 * El estado de resultados de un rango, con todos los rubros en orden. El importe de cada rubro es su efecto en el
 * resultado: los ingresos suman (positivos) y los costos y gastos restan (negativos). `saldos` son el Debe menos el
 * Haber de las cuentas de resultados en el rango, sin la partida de cierre.
 */
export function armarEstadoDeResultados(saldos: readonly SaldoDeRubro[]): EstadoDeResultados {
  const secciones = SECCIONES.map(({ clave, nombre, rubros }) =>
    seccionDe({
      clave,
      nombre,
      filas: rubros.map((rubro) => ({
        clave: rubro,
        nombre: NOMBRES_DE_RUBRO[rubro],
        importeCentavos: -sumaDelRubro(saldos, rubro),
      })),
    }),
  );
  let acumulado = 0;
  const utilidades = SECCIONES.flatMap(({ utilidad }, i) => {
    acumulado += secciones[i]!.totalCentavos;
    return utilidad ? [{ ...utilidad, importeCentavos: acumulado }] : [];
  });
  return { secciones, utilidades };
}
