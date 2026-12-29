import type { CuentaDeEstado } from '../estados/estado.js';
import type { CuentaEnlazada, EnlacesDelCierre } from './enlaces-del-cierre.js';
import type { PartidaCalculada } from './partida-calculada.js';
import { armarCierreDeResultados, type SaldoPorSaldar } from './partida-de-cierre.js';
import { armarTraslado, type TrasladoCalculado } from './partida-de-traslado.js';
import type { CuentaDeRetiros } from './retiros-del-ejercicio.js';

/** Los saldos (Debe − Haber, en centavos) con que se calcula el cierre de un año. */
export interface SaldosDelEjercicio {
  /** Acumulado al 31 de diciembre, sin la partida de cierre del año. */
  al31: ReadonlyMap<string, number>;
  /** Lo movido en el año, sin el cierre ni la apertura del 1 de enero. */
  delAnio: ReadonlyMap<string, number>;
  /** Lo que los traslados de años anteriores movieron después del 31 de diciembre. */
  trasladosPosteriores: ReadonlyMap<string, number>;
  /** Lo que cargó una apertura posterior al 1 de enero. */
  aperturaDelAnio: ReadonlyMap<string, number>;
}

export interface DatosDelCalculo {
  ejercicio: number;
  fechaDelTraslado: string;
  tipoDePersona: 'individual' | 'juridica' | null;
  cuentas: readonly CuentaDeEstado[];
  saldos: SaldosDelEjercicio;
  /** Completos: con problemas no se calcula. */
  enlaces: EnlacesDelCierre;
  cuentaDeIsrSobreIntereses: string | null;
}

export interface CalculoDelCierre {
  /** La utilidad del año es positiva. */
  resultadoCentavos: number;
  deEjerciciosAnterioresCentavos: number;
  resultadoNetoDeLaAperturaCentavos: number;
  isrCentavos: number;
  ingresosCentavos: number;
  costosYGastosCentavos: number;
  retiros: CuentaDeRetiros | null;
  traslado: TrasladoCalculado;
  /** La de cierre y la de traslado, las que haya. */
  partidas: PartidaCalculada[];
}

const sumar = (cuentas: readonly CuentaDeEstado[], saldos: ReadonlyMap<string, number>) =>
  cuentas.reduce((total, { id }) => total + (saldos.get(id) ?? 0), 0);

/** El saldo al 31 de diciembre más lo que un traslado anterior hizo después y lo que el cierre le cargue. */
const conPosteriores = (datos: DatosDelCalculo, cuentaId: string, delCierre: ReadonlyMap<string, number>) =>
  (datos.saldos.al31.get(cuentaId) ?? 0) +
  (datos.saldos.trasladosPosteriores.get(cuentaId) ?? 0) +
  (delCierre.get(cuentaId) ?? 0);

/** Las cifras del año que van a la revisión y a la constancia. */
function cifrasDelAnio({ cuentas, saldos, cuentaDeIsrSobreIntereses }: DatosDelCalculo) {
  const resultados = cuentas.filter(({ tipo }) => tipo === 'resultados');
  const isr = resultados.filter(
    ({ rubro, id }) => rubro === 'impuesto_sobre_la_renta' && id !== cuentaDeIsrSobreIntereses,
  );
  const movidos = resultados.map(({ id }) => saldos.delAnio.get(id) ?? 0);
  const deResultado = cuentas.filter(({ rubro }) => rubro === 'resultado_del_ejercicio');
  return {
    resultadoCentavos: 0 - sumar(resultados, saldos.delAnio),
    resultadoNetoDeLaAperturaCentavos: 0 - sumar(deResultado, saldos.aperturaDelAnio),
    isrCentavos: sumar(isr, saldos.delAnio),
    ingresosCentavos: 0 - movidos.filter((valor) => valor < 0).reduce((a, b) => a + b, 0),
    costosYGastosCentavos: movidos.filter((valor) => valor > 0).reduce((a, b) => a + b, 0),
  };
}

function cierreDeResultados(datos: DatosDelCalculo, resultadoCentavos: number) {
  const resultados: SaldoPorSaldar[] = datos.cuentas
    .filter(({ tipo, esDeDetalle }) => tipo === 'resultados' && esDeDetalle)
    .map(({ id, codigo }) => ({ cuentaId: id, codigo, saldo: datos.saldos.al31.get(id) ?? 0 }));
  return armarCierreDeResultados({
    ejercicio: datos.ejercicio,
    resultados,
    delEjercicioCentavos: resultadoCentavos,
    resultadoDelEjercicioId: datos.enlaces.resultadoDelEjercicio!.id,
    resultadosAcumuladosId: datos.enlaces.resultadosAcumulados!.id,
  });
}

const comoRetiros = (cuenta: CuentaEnlazada, saldo: number): CuentaDeRetiros => ({
  cuentaId: cuenta.id,
  rubro: cuenta.rubro,
  naturaleza: cuenta.naturaleza,
  saldo,
});

/** Lo que queda en cada cuenta de «Resultado del ejercicio» después de la partida de cierre. */
const saldosDelResultado = (datos: DatosDelCalculo, delCierre: Map<string, number>) =>
  datos.cuentas
    .filter(({ rubro, esDeDetalle }) => rubro === 'resultado_del_ejercicio' && esDeDetalle)
    .map(({ id, codigo }) => ({ cuentaId: id, codigo, saldo: conPosteriores(datos, id, delCierre) }));

/**
 * Las dos partidas del cierre de un año (§5), con los saldos ya reunidos: el traslado salda «Resultado del ejercicio» y
 * los retiros tal como quedan después de la partida de cierre.
 */
export function calcularCierre(datos: DatosDelCalculo): CalculoDelCierre {
  const cifras = cifrasDelAnio(datos);
  const cierre = cierreDeResultados(datos, cifras.resultadoCentavos);
  const delCierre = new Map(cierre.partida?.lineas.map((l) => [l.cuentaId, l.debe - l.haber]));
  const { retiros, capital, resultadosAcumulados } = datos.enlaces;
  const retirado = retiros ? comoRetiros(retiros, conPosteriores(datos, retiros.id, delCierre)) : null;
  const traslado = armarTraslado({
    ejercicio: datos.ejercicio,
    fecha: datos.fechaDelTraslado,
    tipoDePersona: datos.tipoDePersona,
    resultadoDelEjercicio: saldosDelResultado(datos, delCierre),
    resultadosAcumuladosId: resultadosAcumulados!.id,
    capitalId: capital?.id ?? null,
    retiros: retirado,
    deEjerciciosAnterioresCentavos: cierre.deEjerciciosAnterioresCentavos,
  });
  return {
    ...cifras,
    deEjerciciosAnterioresCentavos: cierre.deEjerciciosAnterioresCentavos,
    retiros: retirado,
    traslado,
    partidas: [cierre.partida, traslado.partida].filter((partida) => partida !== null),
  };
}
