import type { ClaseDeFlujo } from '../clasificaciones-de-cuenta.js';
import { NOMBRES_DE_RUBRO, RUBROS, type Rubro } from '../rubros.js';
import { seccionDe, type CuentaDeEstado, type FilaDeEstado, type SeccionDeEstado } from './estado.js';

/** El flujo de efectivo indirecto de un rango. */
export interface FlujoDeEfectivo {
  /** El resultado neto del período (sin la partida de cierre): lo primero de la operación. */
  resultadoNetoCentavos: number;
  operacion: SeccionDeEstado;
  inversion: SeccionDeEstado;
  financiamiento: SeccionDeEstado;
  /** Lo que movieron las cuentas de balance sin clase de flujo (debería ser cero: se muestra para que se clasifiquen). */
  sinClasificarCentavos: number;
  /** Operación, inversión, financiamiento y sin clasificar: lo que el método dice que varió el efectivo. */
  variacionCalculadaCentavos: number;
}

type ClaseDeActividad = Exclude<ClaseDeFlujo, 'efectivo' | 'ninguna'>;

const ACTIVIDADES: ReadonlyArray<{ clase: ClaseDeActividad; nombre: string }> = [
  { clase: 'operacion', nombre: 'Actividades de operación' },
  { clase: 'inversion', nombre: 'Actividades de inversión' },
  { clase: 'financiamiento', nombre: 'Actividades de financiamiento' },
];

const SIN_RUBRO = 'sin_rubro';

interface DatosDelFlujo {
  cuentas: readonly CuentaDeEstado[];
  /** Debe − Haber de cada cuenta en el rango, sin la partida de cierre. */
  movimientos: ReadonlyMap<string, number>;
}

/** Las cuentas de detalle de balance que se movieron, con su cambio con el signo al revés (lo que aporta al efectivo). */
const aporteDeBalance = ({ cuentas, movimientos }: DatosDelFlujo) =>
  cuentas
    .filter((cuenta) => cuenta.tipo === 'balance' && cuenta.esDeDetalle)
    .map((cuenta) => ({ cuenta, aporteCentavos: -(movimientos.get(cuenta.id) ?? 0) }))
    .filter(({ aporteCentavos }) => aporteCentavos !== 0);

const ordenDelRubro = (clave: string) => (clave === SIN_RUBRO ? RUBROS.length : RUBROS.indexOf(clave as Rubro));

const nombreDeLaVariacion = (clave: string) =>
  `Variación en ${clave === SIN_RUBRO ? 'otras cuentas' : NOMBRES_DE_RUBRO[clave as Rubro]}`;

/** Las variaciones de las cuentas de balance de una actividad, por rubro y en el orden de los rubros. */
function variacionesDe(actividad: ClaseDeActividad, datos: DatosDelFlujo): FilaDeEstado[] {
  const porRubro = new Map<string, number>();
  for (const { cuenta, aporteCentavos } of aporteDeBalance(datos)) {
    if (cuenta.claseDeFlujo !== actividad) continue;
    const rubro = cuenta.rubro ?? SIN_RUBRO;
    porRubro.set(rubro, (porRubro.get(rubro) ?? 0) + aporteCentavos);
  }
  return [...porRubro]
    .sort(([a], [b]) => ordenDelRubro(a) - ordenDelRubro(b))
    .map(([clave, importeCentavos]) => ({ clave, nombre: nombreDeLaVariacion(clave), importeCentavos }));
}

const sinClasificar = (datos: DatosDelFlujo) =>
  aporteDeBalance(datos)
    .filter(({ cuenta }) => cuenta.claseDeFlujo === null || cuenta.claseDeFlujo === 'ninguna')
    .reduce((total, { aporteCentavos }) => total + aporteCentavos, 0);

const resultadoNeto = ({ cuentas, movimientos }: DatosDelFlujo) =>
  cuentas
    .filter((cuenta) => cuenta.tipo === 'resultados')
    .reduce((total, cuenta) => total - (movimientos.get(cuenta.id) ?? 0), 0);

function seccionDeActividad(actividad: (typeof ACTIVIDADES)[number], datos: DatosDelFlujo): SeccionDeEstado {
  const { clase, nombre } = actividad;
  const filas = variacionesDe(clase, datos);
  const neto = { clave: 'resultado_neto', nombre: 'Resultado neto del período', importeCentavos: resultadoNeto(datos) };
  return seccionDe({ clave: clase, nombre, filas: clase === 'operacion' ? [neto, ...filas] : filas });
}

/**
 * El flujo de efectivo por el método indirecto. Como todo asiento cuadra, lo que varió el efectivo es el resultado neto
 * más el cambio (con el signo al revés) de las demás cuentas de balance, repartido por su clase de flujo.
 */
export function armarFlujoDeEfectivo(datos: DatosDelFlujo): FlujoDeEfectivo {
  const [operacion, inversion, financiamiento] = ACTIVIDADES.map((actividad) =>
    seccionDeActividad(actividad, datos),
  ) as [SeccionDeEstado, SeccionDeEstado, SeccionDeEstado];
  const sinClasificarCentavos = sinClasificar(datos);
  return {
    resultadoNetoCentavos: resultadoNeto(datos),
    operacion,
    inversion,
    financiamiento,
    sinClasificarCentavos,
    variacionCalculadaCentavos:
      operacion.totalCentavos + inversion.totalCentavos + financiamiento.totalCentavos + sinClasificarCentavos,
  };
}
