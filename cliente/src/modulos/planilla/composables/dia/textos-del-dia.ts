import { comoNumero } from './numeros-del-dia';
import {
  nombreDe,
  presentes,
  sinLabor,
  tarjetasQueViajan,
  type DiaEnEdicion,
  type PersonaDelDiaEnEdicion,
  type TarjetaEnEdicion,
} from './edicion-del-dia';
import type { Formas } from './reglas-del-dia';
import type { FormaDeLaPantalla } from '../../servicios/dias-de-cuadrilla.tipos';

export const NOMBRES_DE_CAUSA = {
  acordado: 'Se fue o así se acordó',
  lluvia: 'Llovió',
  empresa: 'Faltó material o lo mandó la empresa',
} as const;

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

/** Lo que la tarjeta muestra siempre: «4 personas, 180 cajas en total». Evita pagarle a cada uno el total. */
export function sumaDeLaTarjeta(tarjeta: TarjetaEnEdicion, forma: FormaDeLaPantalla): string {
  const gente = tarjeta.renglones.length;
  if (!gente) return 'Sin personas todavía';
  if (forma.forma === 'destajo') return `${personasEn(gente)}, ${sumaDeCantidades(tarjeta, forma.unidad ?? 'tarea')}`;
  if (forma.forma === 'hora') {
    const horas = sumar(tarjeta.renglones.map((r) => r.horas));
    return `${personasEn(gente)}, ${horas} ${horas === 1 ? 'hora' : 'horas'} en total`;
  }
  return personasEn(gente);
}

/** Lo que quedó guardado, para compararlo con el cuaderno: solo lo que de verdad se mandó. */
export function sumasDelDia(dia: DiaEnEdicion, formas: Formas): string[] {
  if (dia.nadieTrabajo) return ['Nadie trabajó'];
  return tarjetasQueViajan(dia).map((tarjeta) => {
    const forma = formas.get(tarjeta.formaDeLaborId)!;
    return `${tituloDeTarjeta(forma)}: ${sumaDeLaTarjeta(tarjeta, forma)}`;
  });
}

/** «Misma cantidad a todos», antes de aplicarlo: «4 personas × 45 = 180 cajas». */
export function resultadoDeRepetir(personas: number, texto: string, unidad: string): string | null {
  const cada = comoNumero(texto);
  if (cada === null || !personas) return null;
  const total = redondear(cada * personas);
  return `${personasEn(personas)} × ${cada} = ${total} ${enPlural(unidad, total)}`;
}

const algunos = (personas: PersonaDelDiaEnEdicion[]) => {
  const nombres = personas.slice(0, 3).map(nombreDe).join(', ');
  return personas.length > 3 ? `${nombres} y ${personas.length - 3} más` : nombres;
};

/** ¿Vino exactamente quien se proponía? (todos los de la lista marcados como al abrir) */
function igualQueLaPropuesta(dia: DiaEnEdicion, propuestos: ReadonlySet<string>): boolean {
  const vinieron = presentes(dia);
  return vinieron.length === propuestos.size && vinieron.every((p) => propuestos.has(p.ref));
}

interface Propuesta {
  refs: ReadonlySet<string>;
  /** El último día anotado, si se sabe. */
  fecha: string | null;
}

/** La línea de la barra fija: cuántos vinieron y a quién le falta labor, sin ventana de confirmación. */
export function textoDeLaBarra(dia: DiaEnEdicion, propuesta: Propuesta): string {
  if (dia.nadieTrabajo) return 'Nadie trabajó';
  const vinieron = presentes(dia).length;
  const faltan = sinLabor(dia);
  if (dia.tarjetas.length && faltan.length) {
    return `${vinieron - faltan.length} de ${vinieron} con labor. Faltan: ${algunos(faltan)}`;
  }
  const texto = `${vinieron} ${vinieron === 1 ? 'presente' : 'presentes'}`;
  const igual = propuesta.fecha && igualQueLaPropuesta(dia, propuesta.refs);
  return igual ? `${texto}, igual que el ${diaCorto(propuesta.fecha!)}` : texto;
}

/** Lo que va a pasar al anular, antes de confirmarlo. */
export function resumenDeAnulacion(dia: {
  fecha: string;
  cuadrilla: string;
  personas: unknown[];
  tarjetas: unknown[];
}) {
  const labores = `${dia.tarjetas.length} ${dia.tarjetas.length === 1 ? 'labor' : 'labores'}`;
  return `Se anula el ${diaCorto(dia.fecha)} de ${dia.cuadrilla}: ${personasEn(dia.personas.length)} y ${labores}. Lo anotado deja de pagarse y la fecha queda libre para anotarla de nuevo.`;
}
