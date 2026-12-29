import { COMPLEMENTO_DE_COMISION } from './comision.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { DiasDelTramo } from './dias.js';
import { deCentavosEnteros } from './dinero.js';
import { aEntero, entre, fraccion, por, type Fraccion } from './fraccion.js';
import { proporcionDeLaJornada } from './jornada-parcial.js';
import { lineaDe, sumaDeLineas } from './lineas.js';
import type { LineaCalculada } from './salida.js';

/**
 * El mínimo de un día pagado: por mes o quincena, el mensual publicado repartido entre los días del mes; por semana o
 * catorcena, el diario por cada día de calendario. `null` si no se sabe (no se adivina).
 */
export function minimoDeUnDiaDeComision({ entrada, convencion }: ContextoDeCalculo): Fraccion | null {
  const porMes = entrada.periodicidad === 'mensual' || entrada.periodicidad === 'quincenal';
  const cifra = porMes ? entrada.minimoMensual : entrada.minimoDiario;
  if (cifra === null) return null;
  return entre(deCentavosEnteros(cifra), fraccion(porMes ? convencion.divisorMensual : 1));
}

/** Lo que el mínimo exige por los días pagados de todos los tramos, con la jornada parcial pactada. */
function exigido(dias: readonly DiasDelTramo[], delDia: Fraccion): number {
  return dias.reduce(
    (suma, { tramo, pagados }) => suma + aEntero(por(por(delDia, proporcionDeLaJornada(tramo.condicion)), pagados)),
    0,
  );
}

/** Lo que cuenta para el mínimo de quien cobra solo comisión: la comisión con sus partes y lo ordinario. */
const ganado = (lineas: readonly LineaCalculada[]): number =>
  sumaDeLineas(
    lineas,
    (linea) => linea.tipo === 'ingreso' && (linea.naturaleza === 'comision' || linea.afectaciones.cuentaParaMinimo),
  );

/** ¿Este recibo completa el mínimo de la comisión? No la complementaria (ya lo hizo la ordinaria) ni el de vacaciones. */
export const completaElMinimoDeComision = ({ entrada }: ContextoDeCalculo, dias: readonly DiasDelTramo[]): boolean =>
  !entrada.complementaria &&
  entrada.diasDelGocePagado === undefined &&
  dias.some(({ tramo }) => tramo.condicion.tipoDePago === 'comision');

/**
 * El complemento al salario mínimo de quien cobra solo comisión (CT art. 88; Acuerdo del salario mínimo): se compara en
 * cada pago y no se descuenta después de un mes bueno. No se apaga con `planilla.minimo.complemento` y no genera otra
 * sexta parte, porque el mínimo publicado ya incluye los descansos.
 */
export function lineaDelMinimoDeComision(
  contexto: ContextoDeCalculo,
  { dias, lineas }: { dias: readonly DiasDelTramo[]; lineas: readonly LineaCalculada[] },
): LineaCalculada[] {
  const delDia = completaElMinimoDeComision(contexto, dias) ? minimoDeUnDiaDeComision(contexto) : null;
  if (delDia === null) return [];
  const base = exigido(dias, delDia);
  const monto = base - ganado(lineas);
  if (monto <= 0) return [];
  const datos = { monto, origen: 'sistema', base, valor: null } as const;
  return [lineaDe(contexto.conceptoDeSistema(COMPLEMENTO_DE_COMISION), datos)];
}
