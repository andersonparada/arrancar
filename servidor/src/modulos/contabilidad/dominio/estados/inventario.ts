import { RUBROS_DE_ACTIVO, RUBROS_DE_PASIVO, RUBROS_DE_PATRIMONIO, type Rubro } from '../rubros.js';
import type { ResultadosSinCerrar } from './balance-general.js';
import type { CuentaDeEstado } from './estado.js';

export type ClaveDeGrupoDeInventario = 'activo' | 'pasivo' | 'patrimonio';

/** Una cuenta de detalle con su saldo, o una línea que arma el sistema (sin cuenta) como el resultado sin cerrar. */
export interface LineaDeInventario {
  cuentaId: string | null;
  codigo: string | null;
  nombre: string;
  rubro: Rubro | null;
  /** Con signo de presentación: el saldo natural del grupo es positivo. */
  importeCentavos: number;
}

export interface GrupoDeInventario {
  clave: ClaveDeGrupoDeInventario;
  nombre: string;
  lineas: LineaDeInventario[];
  totalCentavos: number;
}

/** El inventario de la empresa a una fecha: sus cuentas de balance con saldo, en tres grupos, y si cuadra. */
export interface Inventario {
  grupos: GrupoDeInventario[];
  /** El activo es igual al pasivo más el patrimonio. */
  cuadra: boolean;
}

const GRUPOS: ReadonlyArray<{
  clave: ClaveDeGrupoDeInventario;
  nombre: string;
  rubros: readonly Rubro[];
  signo: 1 | -1;
}> = [
  { clave: 'activo', nombre: 'Activo', rubros: RUBROS_DE_ACTIVO, signo: 1 },
  { clave: 'pasivo', nombre: 'Pasivo', rubros: RUBROS_DE_PASIVO, signo: -1 },
  { clave: 'patrimonio', nombre: 'Patrimonio', rubros: RUBROS_DE_PATRIMONIO, signo: -1 },
];

const lineaDeSistema = (nombre: string, importeCentavos: number): LineaDeInventario[] =>
  importeCentavos === 0 ? [] : [{ cuentaId: null, codigo: null, nombre, rubro: null, importeCentavos }];

/** Lo que el sistema suma al patrimonio para que cuadre: el resultado que las cuentas de resultados no han cerrado. */
const resultadosDelSistema = (
  { delEjercicioCentavos, deEjerciciosAnterioresCentavos, sinTrasladarCentavos = 0 }: ResultadosSinCerrar,
  rotuloDelEjercicio: string,
) => [
  ...lineaDeSistema('Resultados de ejercicios anteriores sin cerrar', deEjerciciosAnterioresCentavos),
  ...lineaDeSistema('Resultados de ejercicios anteriores sin trasladar', sinTrasladarCentavos),
  ...lineaDeSistema(rotuloDelEjercicio, delEjercicioCentavos),
];

/**
 * El inventario: las cuentas de detalle de balance con saldo, agrupadas en activo, pasivo y patrimonio (según su
 * rubro), en el orden en que vengan las cuentas. El patrimonio incluye el resultado que aún no se cerró.
 */
export function armarInventario(datos: {
  cuentas: readonly CuentaDeEstado[];
  saldos: ReadonlyMap<string, number>;
  resultados: ResultadosSinCerrar;
  /** Cómo se llama la línea del resultado del ejercicio (por omisión «Resultado del ejercicio»). */
  rotuloDelResultado?: string;
}): Inventario {
  const grupos = GRUPOS.map(({ clave, nombre, rubros, signo }) => {
    const lineas: LineaDeInventario[] = datos.cuentas
      .filter((c) => c.tipo === 'balance' && c.esDeDetalle && c.rubro && rubros.includes(c.rubro))
      .map((c) => ({
        cuentaId: c.id,
        codigo: c.codigo,
        nombre: c.nombre,
        rubro: c.rubro,
        importeCentavos: signo * (datos.saldos.get(c.id) ?? 0),
      }))
      .filter((linea) => linea.importeCentavos !== 0);
    if (clave === 'patrimonio')
      lineas.push(...resultadosDelSistema(datos.resultados, datos.rotuloDelResultado ?? 'Resultado del ejercicio'));
    return { clave, nombre, lineas, totalCentavos: lineas.reduce((total, l) => total + l.importeCentavos, 0) };
  });
  const [activo, pasivo, patrimonio] = grupos as [GrupoDeInventario, GrupoDeInventario, GrupoDeInventario];
  return { grupos, cuadra: activo.totalCentavos === pasivo.totalCentavos + patrimonio.totalCentavos };
}
