import { NOMBRES_DE_RUBRO, RUBROS_DE_ACTIVO, RUBROS_DE_PASIVO, RUBROS_DE_PATRIMONIO, type Rubro } from '../rubros.js';
import { seccionDe, sumaDelRubro, type SaldoDeRubro, type SeccionDeEstado } from './estado.js';

/**
 * Lo que las cuentas de resultados todavía no han llevado al patrimonio (el cierre anual lo hace), con signo de
 * presentación: la utilidad es positiva. El del ejercicio es lo que se ganó desde el 1 de enero del corte; el de
 * ejercicios anteriores, lo que quedó sin cerrar de años pasados.
 */
export interface ResultadosSinCerrar {
  delEjercicioCentavos: number;
  deEjerciciosAnterioresCentavos: number;
  /** Lo de años ya cerrados que sigue en «Resultado del ejercicio» porque su traslado no se ha hecho a la fecha. */
  sinTrasladarCentavos?: number;
}

export interface BalanceGeneral {
  secciones: SeccionDeEstado[];
  totalActivoCentavos: number;
  totalPasivoCentavos: number;
  totalPatrimonioCentavos: number;
  /** El activo es igual al pasivo más el patrimonio. */
  cuadra: boolean;
}

interface DefinicionDeSeccion {
  clave: string;
  nombre: string;
  rubros: readonly Rubro[];
  /** `undefined` en el patrimonio, que no se separa en corriente y no corriente. */
  corriente?: boolean;
  /** 1 si el saldo deudor suma (activo) y -1 si el acreedor suma (pasivo y patrimonio). */
  signo: 1 | -1;
}

const SECCIONES: readonly DefinicionDeSeccion[] = [
  { clave: 'activo_corriente', nombre: 'Activo corriente', rubros: RUBROS_DE_ACTIVO, corriente: true, signo: 1 },
  {
    clave: 'activo_no_corriente',
    nombre: 'Activo no corriente',
    rubros: RUBROS_DE_ACTIVO,
    corriente: false,
    signo: 1,
  },
  { clave: 'pasivo_corriente', nombre: 'Pasivo corriente', rubros: RUBROS_DE_PASIVO, corriente: true, signo: -1 },
  {
    clave: 'pasivo_no_corriente',
    nombre: 'Pasivo no corriente',
    rubros: RUBROS_DE_PASIVO,
    corriente: false,
    signo: -1,
  },
  { clave: 'patrimonio', nombre: 'Patrimonio', rubros: RUBROS_DE_PATRIMONIO, signo: -1 },
];

/** Los resultados sin cerrar se suman a las dos líneas del patrimonio que los reciben. */
function ajusteDelPatrimonio(rubro: Rubro, resultados: ResultadosSinCerrar): number {
  if (rubro === 'resultado_del_ejercicio') return resultados.delEjercicioCentavos;
  if (rubro === 'resultados_acumulados') {
    return resultados.deEjerciciosAnterioresCentavos + (resultados.sinTrasladarCentavos ?? 0);
  }
  return 0;
}

function seccionDelBalance(
  definicion: DefinicionDeSeccion,
  datos: { saldos: readonly SaldoDeRubro[]; resultados: ResultadosSinCerrar },
): SeccionDeEstado {
  const { clave, nombre, rubros, corriente, signo } = definicion;
  const filas = rubros.map((rubro) => ({
    clave: rubro,
    nombre: NOMBRES_DE_RUBRO[rubro],
    importeCentavos:
      signo * sumaDelRubro(datos.saldos, rubro, corriente) +
      (clave === 'patrimonio' ? ajusteDelPatrimonio(rubro, datos.resultados) : 0),
  }));
  return seccionDe({ clave, nombre, filas });
}

/**
 * El balance general (estado de situación financiera) con todos los rubros, en orden, aunque estén en cero. El activo
 * suma el saldo deudor; el pasivo y el patrimonio, el acreedor. Un rubro se queda con el neto de sus cuentas (la
 * depreciación acumulada resta de Propiedad, planta y equipo).
 */
export function armarBalanceGeneral(datos: {
  saldos: readonly SaldoDeRubro[];
  resultados: ResultadosSinCerrar;
}): BalanceGeneral {
  const secciones = SECCIONES.map((definicion) => seccionDelBalance(definicion, datos));
  const total = (...claves: string[]) =>
    secciones.filter((s) => claves.includes(s.clave)).reduce((suma, s) => suma + s.totalCentavos, 0);
  const totalActivoCentavos = total('activo_corriente', 'activo_no_corriente');
  const totalPasivoCentavos = total('pasivo_corriente', 'pasivo_no_corriente');
  const totalPatrimonioCentavos = total('patrimonio');
  return {
    secciones,
    totalActivoCentavos,
    totalPasivoCentavos,
    totalPatrimonioCentavos,
    cuadra: totalActivoCentavos === totalPasivoCentavos + totalPatrimonioCentavos,
  };
}
