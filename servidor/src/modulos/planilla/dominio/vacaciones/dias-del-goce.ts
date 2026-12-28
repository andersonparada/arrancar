import { inicioDeLaSemana } from '../calculo/calendario-de-calculo.js';
import { GoceInvalido } from '../errores-de-vacaciones.js';
import { sumarDias } from '../periodos-de-planilla.js';

/** Tope de días calendario de un goce. */
export const DIAS_MAXIMOS_DEL_GOCE = 60;
const SABADO = 6;

export interface DatosDeLosDias {
  primerDia: string;
  /** Días hábiles pedidos, en medios días. */
  diasHabiles: number;
  /** La fecha ancla del grupo de pago y los días de la semana que se trabajan: de ellos salen los descansos. */
  fechaAncla: string;
  diasDeLaSemana: number;
  /** Los asuetos de la persona (de ley, de su localidad y de la empresa). */
  asuetos: readonly { fecha: string; medioDia: boolean }[];
  /** Con semana de seis: esta persona no trabaja los sábados. */
  sabadoLibre?: boolean;
}

export type TipoDeDiaDelGoce = 'habil' | 'medio_asueto' | 'asueto' | 'descanso';

export interface DiaDelGoce {
  fecha: string;
  tipo: TipoDeDiaDelGoce;
  /** Días hábiles que gasta: 1, medio o ninguno. */
  gasta: number;
}

export interface DiasDelGoce {
  desde: string;
  hasta: string;
  regreso: string;
  diasCalendario: number;
  diasHabiles: number;
  dias: DiaDelGoce[];
}

const GASTO: Readonly<Record<TipoDeDiaDelGoce, number>> = { habil: 1, medio_asueto: 0.5, asueto: 0, descanso: 0 };

const esSabado = (fecha: string): boolean => new Date(`${fecha}T00:00:00Z`).getUTCDay() === SABADO;

/** El descanso son los últimos días de la semana según la fecha ancla; el asueto entero manda sobre el hábil. */
function tipoDe(fecha: string, datos: DatosDeLosDias): TipoDeDiaDelGoce {
  const inicio = inicioDeLaSemana(fecha, datos.fechaAncla);
  if (fecha >= sumarDias(inicio, datos.diasDeLaSemana)) return 'descanso';
  if (datos.sabadoLibre === true && esSabado(fecha)) return 'descanso';
  const delDia = datos.asuetos.filter((asueto) => asueto.fecha === fecha);
  if (delDia.some(({ medioDia }) => !medioDia)) return 'asueto';
  return delDia.length > 0 ? 'medio_asueto' : 'habil';
}

const diaDe = (fecha: string, datos: DatosDeLosDias): DiaDelGoce => {
  const tipo = tipoDe(fecha, datos);
  return { fecha, tipo, gasta: GASTO[tipo] };
};

function exigirPedidoValido(datos: DatosDeLosDias): void {
  const { diasHabiles, primerDia } = datos;
  if (!(diasHabiles > 0) || (diasHabiles * 2) % 1 !== 0) {
    throw new GoceInvalido('Escriba los días hábiles en días o medios días, mayores que cero.', {
      campo: 'diasHabiles',
    });
  }
  if (GASTO[tipoDe(primerDia, datos)] === 0) {
    throw new GoceInvalido('El goce empieza en un día hábil: ese día es de descanso o asueto.', { campo: 'primerDia' });
  }
}

/** Del primer día hasta la primera fecha en que lo gastado llega a lo pedido (o lo pasa por medio día). */
function hastaGastarlos(datos: DatosDeLosDias): DiaDelGoce[] {
  const dias: DiaDelGoce[] = [];
  let gastado = 0;
  for (let fecha = datos.primerDia; gastado < datos.diasHabiles; fecha = sumarDias(fecha, 1)) {
    if (dias.length === DIAS_MAXIMOS_DEL_GOCE) {
      const mensaje = `Un goce no pasa de ${DIAS_MAXIMOS_DEL_GOCE} días calendario: pida menos días.`;
      throw new GoceInvalido(mensaje, { campo: 'diasHabiles' });
    }
    const dia = diaDe(fecha, datos);
    dias.push(dia);
    gastado += dia.gasta;
  }
  return dias;
}

/** ¿Los seis días anteriores están todos en el goce o no eran hábiles? Entonces el descanso cierra una semana gozada. */
function cierraSemanaGozada(descanso: string, datos: DatosDeLosDias): boolean {
  const semana = [1, 2, 3, 4, 5, 6].map((atras) => sumarDias(descanso, -atras));
  return semana.every((fecha) => fecha >= datos.primerDia || GASTO[tipoDe(fecha, datos)] === 0);
}

/** Los descansos que siguen a una semana gozada completa también son del goce (cada descanso tiene un solo pagador). */
function conSusDescansos(dias: DiaDelGoce[], datos: DatosDeLosDias): DiaDelGoce[] {
  for (let fecha = sumarDias(dias.at(-1)!.fecha, 1); ; fecha = sumarDias(fecha, 1)) {
    const dia = diaDe(fecha, datos);
    if (dia.tipo !== 'descanso' || !cierraSemanaGozada(fecha, datos)) return dias;
    dias.push(dia);
  }
}

function diaDeRegreso(hasta: string, datos: DatosDeLosDias): string {
  let fecha = sumarDias(hasta, 1);
  while (GASTO[tipoDe(fecha, datos)] === 0) fecha = sumarDias(fecha, 1);
  return fecha;
}

/**
 * El día de regreso de un goce ya registrado: de él solo se guardan el primer día, los días calendario y los hábiles, así
 * que se prueba con y sin el sábado libre; si el calendario cambió desde entonces, el primer día de trabajo tras el último.
 */
export function regresoDelGoce(datos: DatosDeLosDias, diasCalendario: number): string {
  for (const sabadoLibre of [false, true]) {
    const conSabado = { ...datos, sabadoLibre };
    if (GASTO[tipoDe(datos.primerDia, conSabado)] === 0) continue;
    const calculado = calcularDiasDelGoce(conSabado);
    if (calculado.diasCalendario === diasCalendario) return calculado.regreso;
  }
  return diaDeRegreso(sumarDias(datos.primerDia, diasCalendario - 1), datos);
}

/**
 * Los días calendario de un goce a partir de su primer día y sus días hábiles (CT art. 130): los descansos y los asuetos
 * no gastan, el medio asueto gasta medio.
 * @throws GoceInvalido
 */
export function calcularDiasDelGoce(datos: DatosDeLosDias): DiasDelGoce {
  exigirPedidoValido(datos);
  const dias = conSusDescansos(hastaGastarlos(datos), datos);
  const hasta = dias.at(-1)!.fecha;
  return {
    desde: datos.primerDia,
    hasta,
    regreso: diaDeRegreso(hasta, datos),
    diasCalendario: dias.length,
    diasHabiles: datos.diasHabiles,
    dias,
  };
}
