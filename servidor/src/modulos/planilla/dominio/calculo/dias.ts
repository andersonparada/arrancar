import { cobraPorCalendario } from '../datos-de-puesto.js';
import { diasDelRango, estaEnElRango } from './calendario-de-calculo.js';
import { diasSinGoce } from './dias-de-goce.js';
import type { ContextoDeCalculo } from './contexto.js';
import { diasNuevosPorFecha } from './dias-por-fecha.js';
import { numeroDeTexto } from './dinero.js';
import type { NovedadDeCalculo, TramoDeCalculo } from './entrada.js';
import { esDelIgss, rachaDelIgss } from './incapacidad.js';
import { CERO, fraccion, mayor, menor, restar, sumaDe, sumar, type Fraccion } from './fraccion.js';

/** Los días de un tramo de la condición (§3.9, paso 1; D22-8). */
export interface DiasDelTramo {
  tramo: TramoDeCalculo;
  /** Quien cobra por lo laborado (jornal, destajo y mixto) o por el calendario (sueldo). */
  esJornalero: boolean;
  /** Días del tramo dentro de la relación laboral (convención del grupo). */
  enLaRelacion: number;
  /** Ausencias que bajan los días pagados. */
  bajas: Fraccion;
  conGoce: Fraccion;
  laborados: Fraccion;
  /** Del jornalero, sus días que cuentan por fecha. */
  porFecha: ReadonlyMap<string, Fraccion>;
  /** Días pagados antes de sumar el séptimo y los asuetos. */
  pagados: Fraccion;
}

const BAJAN_LOS_DIAS = ['injustificada', 'permiso_sin_goce', 'suspension_igss', 'suspension_sin_cobertura_igss'];

const cantidadDe = (novedad: NovedadDeCalculo): Fraccion =>
  novedad.cantidad === null ? CERO : numeroDeTexto(novedad.cantidad);

/** Las novedades vigentes del tramo. */
export const delTramo = (novedades: readonly NovedadDeCalculo[], tramo: TramoDeCalculo): NovedadDeCalculo[] =>
  novedades.filter((novedad) => estaEnElRango(novedad.fecha, tramo));

function bajasDe(ausencias: readonly NovedadDeCalculo[], contexto: ContextoDeCalculo): Fraccion {
  const racha = rachaDelIgss(contexto);
  const bajan = ausencias.filter((novedad) => BAJAN_LOS_DIAS.includes(novedad.motivoDeAusencia ?? ''));
  return sumaDe(
    bajan.map((novedad) =>
      // El día en que empieza una incapacidad del IGSS lo paga el patrono (Acuerdo 410): no baja los días.
      esDelIgss(novedad) && racha.empieza(novedad.fecha)
        ? restar(cantidadDe(novedad), menor(cantidadDe(novedad), fraccion(1)))
        : cantidadDe(novedad),
    ),
  );
}

/** Los días del tramo: pagados por el calendario (sueldo) o por lo laborado (jornal, destajo y mixto). */
export function diasDelTramo(tramo: TramoDeCalculo, contexto: ContextoDeCalculo): DiasDelTramo {
  const novedades = delTramo(contexto.entrada.novedades, tramo);
  const ausencias = novedades.filter((novedad) => novedad.clase === 'ausencia');
  const esJornalero = !cobraPorCalendario(tramo.condicion.tipoDePago);
  const enLaRelacion = diasDelRango(tramo, contexto.convencion);
  const bajas = bajasDe(ausencias, contexto);
  const conGoce = sumaDe(
    ausencias.filter((novedad) => novedad.motivoDeAusencia === 'permiso_con_goce').map(cantidadDe),
  );
  const delCalendario = contexto.entrada.complementaria
    ? CERO
    : mayor(CERO, restar(diasSinGoce(tramo, contexto, contexto.convencion), bajas));
  const yaTomadas = delTramo(contexto.entrada.yaPagado.novedades, tramo);
  const porFecha: ReadonlyMap<string, Fraccion> = esJornalero
    ? diasNuevosPorFecha({ pendientes: novedades, yaTomadas }, contexto.entrada.tramos)
    : new Map();
  const laborados = esJornalero ? sumaDe([...porFecha.values()]) : mayor(CERO, restar(delCalendario, conGoce));
  const pagados = esJornalero ? sumar(laborados, conGoce) : delCalendario;
  return { tramo, esJornalero, enLaRelacion, bajas, conGoce, laborados, porFecha, pagados };
}

/** Los días del recibo de vacaciones: los calendario del goce, todos pagados, con la condición del último tramo. */
function diasDelGoce(contexto: ContextoDeCalculo, cuantos: number): DiasDelTramo {
  const tramo = contexto.entrada.tramos.at(-1)!;
  const dias = fraccion(cuantos);
  const comun = { bajas: CERO, conGoce: CERO, laborados: dias, porFecha: new Map(), pagados: dias };
  return { tramo, esJornalero: false, enLaRelacion: cuantos, ...comun };
}

/** Los tramos con sus días; el cálculo trabaja siempre sobre esta lista. */
export function diasDeLosTramos(contexto: ContextoDeCalculo): DiasDelTramo[] {
  const { diasDelGocePagado } = contexto.entrada;
  if (diasDelGocePagado !== undefined) return [diasDelGoce(contexto, diasDelGocePagado)];
  return contexto.entrada.tramos.map((tramo) => diasDelTramo(tramo, contexto));
}

/** La novedad que cae en un tramo; las que caen fuera de todos se reportan aparte. */
export function novedadesFueraDeLaRelacion(contexto: ContextoDeCalculo): NovedadDeCalculo[] {
  const { tramos, novedades } = contexto.entrada;
  return novedades.filter((novedad) => !tramos.some((tramo) => estaEnElRango(novedad.fecha, tramo)));
}
