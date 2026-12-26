import { comoNumero, malEscrito } from './numeros-del-dia';
import {
  nombreDe,
  presentes,
  sinLabor,
  tarjetasQueViajan,
  type DiaEnEdicion,
  type PersonaDelDiaEnEdicion,
  type TarjetaEnEdicion,
} from './edicion-del-dia';
import { esCorta, horasEnTexto } from './horario-del-dia';
import { causaDe, estaIncompleto, type Formas } from './reglas-del-dia';
import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

const DIAS_DE_LA_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** «martes 12», a partir de `AAAA-MM-DD`, sin que la zona horaria corra el día. */
export function diaCorto(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (!anio || !mes || !dia) return fecha;
  return `${DIAS_DE_LA_SEMANA[new Date(anio, mes - 1, dia).getDay()]} ${dia}`;
}

/** «cajas» de «caja». Las abreviaturas y las unidades de varias palabras se dejan como se escribieron. */
export function enPlural(unidad: string, cuantas: number): string {
  if (cuantas === 1 || unidad.length <= 3 || /[\s.]/.test(unidad) || unidad.endsWith('s')) return unidad;
  return /[aeiouáéó]$/i.test(unidad) ? `${unidad}s` : `${unidad}es`;
}

export const tituloDeTarjeta = (forma: FormaDeLaPantalla): string => {
  const como =
    forma.forma === 'destajo' ? `por ${forma.unidad ?? 'tarea'}` : `por ${forma.forma === 'dia' ? 'día' : 'hora'}`;
  return [forma.labor, forma.variante, como].filter(Boolean).join(' · ');
};

const redondear = (numero: number) => Math.round(numero * 100) / 100;
const sumar = (textos: string[]) => redondear(textos.reduce((total, t) => total + (comoNumero(t) ?? 0), 0));
const personasEn = (n: number) => `${n} ${n === 1 ? 'persona' : 'personas'}`;

function sumaDeCantidades(tarjeta: TarjetaEnEdicion, unidad: string): string {
  const delGrupo = tarjeta.modo === 'total_del_grupo';
  const total = sumar(delGrupo ? [tarjeta.total] : tarjeta.renglones.map((r) => r.cantidad));
  const faltan = delGrupo ? 0 : tarjeta.renglones.filter((r) => comoNumero(r.cantidad) === null).length;
  if (delGrupo ? comoNumero(tarjeta.total) === null : faltan === tarjeta.renglones.length) {
    return `falta cuántas ${enPlural(unidad, 2)}`;
  }
  const texto = `${total} ${enPlural(unidad, total)} en total`;
  return faltan ? `${texto}; falta lo de ${personasEn(faltan)}` : texto;
}

/** Las cifras con que se suma la tarjeta, según se pague por destajo o por hora. */
function cifrasDeLaTarjeta(tarjeta: TarjetaEnEdicion, { forma }: FormaDeLaPantalla): string[] {
  if (forma === 'hora') return tarjeta.renglones.map((r) => r.horas);
  if (forma !== 'destajo') return [];
  return tarjeta.modo === 'total_del_grupo' ? [tarjeta.total] : tarjeta.renglones.map((r) => r.cantidad);
}

/** Lo que la tarjeta muestra siempre: «4 personas, 180 cajas en total». Evita pagarle a cada uno el total. */
export function sumaDeLaTarjeta(tarjeta: TarjetaEnEdicion, forma: FormaDeLaPantalla): string {
  const gente = tarjeta.renglones.length;
  if (!gente) return 'Sin personas todavía';
  if (cifrasDeLaTarjeta(tarjeta, forma).some(malEscrito)) return `${personasEn(gente)}, hay cifras por revisar`;
  if (forma.forma === 'destajo') return `${personasEn(gente)}, ${sumaDeCantidades(tarjeta, forma.unidad ?? 'tarea')}`;
  if (forma.forma === 'hora') {
    if (tarjeta.renglones.every((r) => comoNumero(r.horas) === null)) return `${personasEn(gente)}, faltan las horas`;
    const horas = sumar(tarjeta.renglones.map((r) => r.horas));
    return `${personasEn(gente)}, ${horas} ${horas === 1 ? 'hora' : 'horas'} en total`;
  }
  return personasEn(gente);
}

/** Lo que quedó guardado, para compararlo con el cuaderno: solo lo que de verdad se mandó. */
export function sumasDelDia(dia: DiaEnEdicion, formas: Formas): string[] {
  if (dia.nadieTrabajo) return ['Nadie trabajó'];
  const labores = tarjetasQueViajan(dia).map((tarjeta) => {
    const forma = formas.get(tarjeta.formaDeLaborId)!;
    return `${tituloDeTarjeta(forma)}: ${sumaDeLaTarjeta(tarjeta, forma)}`;
  });
  return [asistenciaDe(dia), ...delSabado(dia, formas), ...labores];
}

/** Cuántos quedan con la jornada normal corta: la oficina lo coteja de un vistazo. */
function delSabado(dia: DiaEnEdicion, formas: Formas): string[] {
  const cuantos = presentes(dia).filter((p) =>
    dia.horasCortas
      ? esCorta(p) && !estaIncompleto(dia, p, formas)
      : estaIncompleto(dia, p, formas) && causaDe(dia, p) === 'horario_normal',
  ).length;
  if (!cuantos) return [];
  const titulo = dia.horasCortas ? `Jornada normal de ${horasEnTexto(dia.horasCortas)}` : 'Sábado de jornada normal';
  return [`${titulo}: ${personasEn(cuantos)}`];
}

const vinieronN = (cuantos: number) => `${cuantos} ${cuantos === 1 ? 'vino' : 'vinieron'}`;

/** Lo primero que se coteja con el cuaderno: cuántos vinieron y quién no. */
function asistenciaDe(dia: DiaEnEdicion): string {
  const conSituacion = (situacion: string) => dia.personas.filter((p) => p.situacion === situacion);
  const lista = (texto: string, personas: PersonaDelDiaEnEdicion[]) =>
    personas.length ? ` ${texto}: ${personas.map(nombreDe).join(', ')}.` : '';
  const faltas = lista('Faltaron', conSituacion('falto'));
  const permisos = lista('Con permiso', conSituacion('permiso'));
  return `${vinieronN(presentes(dia).length)}.${faltas}${permisos}${lista('No les tocaba', conSituacion('no_le_tocaba'))}`;
}

/** «Misma cantidad a todos», antes de aplicarlo: «4 personas × 45 = 180 cajas». */
export function resultadoDeRepetir(personas: number, texto: string, unidad: string): string | null {
  const cada = comoNumero(texto);
  if (cada === null || !personas) return null;
  const total = redondear(cada * personas);
  return `${personasEn(personas)} × ${cada} = ${total} ${enPlural(unidad, total)}`;
}

const enLista = (textos: string[]) =>
  textos.length > 1 ? `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)}` : (textos[0] ?? '');

export { enLista };

/** Tres nombres y cuántos más: una cuadrilla entera no cabe en un aviso del celular. */
export const algunosNombres = (nombres: string[]): string =>
  nombres.length > 3 ? `${nombres.slice(0, 3).join(', ')} y ${nombres.length - 3} más` : enLista(nombres);

const algunos = (personas: PersonaDelDiaEnEdicion[]) => algunosNombres(personas.map(nombreDe));

/** Con todos en una planilla no queda nada que guardar en ese día. */
export const todosEnPlanilla = ({ personas }: DiaEnEdicion): boolean =>
  personas.length > 0 && personas.every((p) => p.candado !== null);

/** El último día en que alguien vino; nulo en el primer día de la cuadrilla. */
type UltimoDia = { fecha: string; personas: readonly string[] } | null;

export interface TextoDeLaBarra {
  texto: string;
  /** Con qué comparar, en gris debajo de la cuenta. */
  nota?: string;
}

/** «28 vinieron, 1 faltó, 1 con permiso.»: que la cuenta cuadre con la lista. */
function cuentaDe(dia: DiaEnEdicion): string {
  const de = (situacion: string) => dia.personas.filter((p) => p.situacion === situacion).length;
  const [faltas, permisos] = [de('falto'), de('permiso')];
  const partes = [vinieronN(presentes(dia).length)];
  if (faltas) partes.push(`${faltas} ${faltas === 1 ? 'faltó' : 'faltaron'}`);
  if (permisos) partes.push(`${permisos} con permiso`);
  const libres = de('no_le_tocaba');
  if (libres) partes.push(`a ${libres} no le${libres === 1 ? '' : 's'} tocaba`);
  return `${partes.join(', ')}.`;
}

/** Compara con quienes de verdad vinieron ese día, no con la propuesta. */
function comparacionCon(dia: DiaEnEdicion, ultimo: UltimoDia, posterior?: string | null): TextoDeLaBarra {
  const vinieron = presentes(dia);
  const texto = cuentaDe(dia);
  if (!ultimo) return { texto, nota: notaSinDiasAntes(posterior) };
  const antes = new Set(ultimo.personas);
  if (vinieron.length === antes.size && vinieron.every((p) => antes.has(p.ref))) {
    return { texto, nota: `La misma gente del ${diaCorto(ultimo.fecha)}.` };
  }
  return { texto, nota: `El ${diaCorto(ultimo.fecha)} ${antes.size === 1 ? 'vino' : 'vinieron'} ${antes.size}.` };
}

const notaSinDiasAntes = (posterior?: string | null): string =>
  posterior ? 'No hay días anteriores para comparar.' : 'Es el primer día de esta cuadrilla: revise la lista.';

/** La línea de la barra fija: cuántos vinieron y a quién le falta labor, sin ventana de confirmación. */
export function textoDeLaBarra(dia: DiaEnEdicion, ultimo: UltimoDia, posterior?: string | null): TextoDeLaBarra {
  if (dia.nadieTrabajo) return { texto: 'Nadie trabajó' };
  const sin = sinLabor(dia);
  const sinLaborTexto = dia.tarjetas.length && sin.length ? `${sin.length} sin labor: ${algunos(sin)}.` : null;
  const libres = enDescansoSinMarcar(dia);
  if (libres) return { texto: libres, ...(sinLaborTexto ? { nota: sinLaborTexto } : {}) };
  return sinLaborTexto ? { texto: sinLaborTexto } : comparacionCon(dia, ultimo, posterior);
}

/** En descanso o asueto la lista viene sin marcar: se dice quiénes quedan fuera, para no olvidar a quien sí trabajó. */
function enDescansoSinMarcar(dia: DiaEnEdicion): string | null {
  if (!dia.personas.some((p) => p.descanso === 'si')) return null;
  const sinMarcar = dia.personas.filter((p) => p.situacion === null).length;
  if (!sinMarcar) return null;
  const quedan = sinMarcar === 1 ? 'no queda anotado' : 'no quedan anotados';
  return `${cuentaDe(dia)} ${sinMarcar} sin marcar: ${quedan}.`;
}

/** «Dejó este día a medias a las 8:40 p. m.», con la fecha solo si no fue hoy. */
export function textoDelBorrador(guardadoEn: string, ahora = new Date()): string {
  const cuando = new Date(guardadoEn);
  const hora = cuando.toLocaleTimeString('es-GT', { hour: 'numeric', minute: '2-digit' });
  const local = `${cuando.getFullYear()}-${cuando.getMonth() + 1}-${cuando.getDate()}`;
  const esHoy = cuando.toDateString() === ahora.toDateString();
  const texto = `Dejó este día a medias ${esHoy ? '' : `el ${diaCorto(local)} `}a las ${hora}`;
  return texto.endsWith('.') ? texto : `${texto}.`;
}

/** Qué hacer cuando no hay días anteriores de donde proponer quién vino. */
export const avisoSinDiasAntes = (posterior?: string | null): string =>
  posterior
    ? `No hay días anotados antes de esta fecha. Esta es la gente que aparece desde el ${diaCorto(posterior)}: toque a quienes vinieron.`
    : 'Primer día de esta cuadrilla. Toque a quienes vinieron.';

/** Lo que la barra ofrece ir a ver, sin repetirlo: así no tapa la pantalla. Nulo si no hay nada. */
export function resumenDeAvisos({
  rechazos,
  rara,
  faltantes,
}: {
  rechazos?: readonly string[];
  rara?: unknown;
  faltantes?: string | null;
}): string | null {
  if (rechazos?.length) return 'No se guardó: ver por qué';
  if (rara) return 'Revise una cantidad';
  return faltantes ? 'Faltan cantidades' : null;
}

/** Lo que va a pasar al anular, antes de confirmarlo. */
export function resumenDeAnulacion(
  dia: { fecha: string; cuadrilla: string; personas: unknown[]; tarjetas: { lugar?: unknown }[] },
  conCultivos = false,
) {
  const labores = `${dia.tarjetas.length} ${dia.tarjetas.length === 1 ? 'labor' : 'labores'}`;
  const deCultivos =
    conCultivos && dia.tarjetas.some((t) => t.lugar) ? ' También se anulan sus labores en Cultivos.' : '';
  return `Se anula el ${diaCorto(dia.fecha)} de ${dia.cuadrilla}: ${personasEn(dia.personas.length)} y ${labores}. Lo anotado deja de pagarse y la fecha queda libre para anotarla de nuevo.${deCultivos}`;
}
