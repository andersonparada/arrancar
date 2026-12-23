import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { AsistenteDeJornada, PersonaDelReparto, PersonaSugerida } from '../../servicios/jornadas.api';
import type { TipoDePago } from '../../servicios/puestos.api';
import { personaAEnviar, type PersonaEnEdicion } from '../trabajadores/edicion-de-alta-rapida';

export type FormaElegida = 'dia' | 'tarea' | 'dia_y_tarea';
export type Jornales = '0.5' | '1';

/** Una persona puesta en el reparto, mientras todavía no se guarda. */
export interface ParteEnEdicion {
  clave: string;
  trabajadorId: string | null;
  nombre: string;
  jornales: Jornales;
  unidades: string;
  sePagaPor: FormaElegida;
  /** `null` para quien se da de alta o mientras no llega su dato. */
  tipoDePago: TipoDePago | null;
  cobraLasUnidades: boolean;
  conAusencia: boolean;
  /** Solo para quien se va a dar de alta al guardar. */
  nueva: PersonaEnEdicion | null;
}

/** Las personas, jornales y unidades en centésimas, para sumar sin errores de redondeo. */
export interface Cantidades {
  personas: number;
  jornales: number;
  unidades: number;
}

const UNIDADES = /^\d{1,8}(\.\d{1,2})?$/;

export const unidadesValidas = (texto: string): boolean =>
  texto.trim() === '' || (UNIDADES.test(texto.trim()) && Number(texto) > 0);

const enCentesimas = (texto: string): number => (unidadesValidas(texto) ? Math.round(Number(texto || '0') * 100) : 0);

const textoDeCentesimas = (centesimas: number): string => String(centesimas / 100);

export function parteDeSugerida(sugerida: PersonaSugerida, mixto: 'tarea' | 'dia_y_tarea'): ParteEnEdicion {
  return {
    clave: sugerida.trabajadorId,
    trabajadorId: sugerida.trabajadorId,
    nombre: sugerida.nombre,
    jornales: Number(sugerida.registrado) > 0 ? '0.5' : '1',
    unidades: '',
    sePagaPor: mixto,
    tipoDePago: sugerida.tipoDePago,
    cobraLasUnidades: sugerida.cobraLasUnidades,
    conAusencia: sugerida.conAusencia,
    nueva: null,
  };
}

/** El reparto que ya estaba guardado, para cambiarlo. */
export function parteDeAsistente(asistente: AsistenteDeJornada, mixto: 'tarea' | 'dia_y_tarea'): ParteEnEdicion {
  return {
    clave: asistente.trabajadorId,
    trabajadorId: asistente.trabajadorId,
    nombre: asistente.nombre,
    jornales: asistente.jornales,
    unidades: asistente.unidades === null ? '' : String(Number(asistente.unidades)),
    sePagaPor: asistente.sePagaPor === 'sueldo' ? mixto : asistente.sePagaPor,
    tipoDePago: null,
    cobraLasUnidades: true,
    conAusencia: false,
    nueva: null,
  };
}

/** Completa las partes guardadas con lo que solo dicen las sugerencias (cómo cobra cada persona). */
export function conDatosDeSugeridas(partes: ParteEnEdicion[], sugeridas: PersonaSugerida[]): ParteEnEdicion[] {
  const porId = new Map(sugeridas.map((s) => [s.trabajadorId, s]));
  return partes.map((parte) => {
    const dato = porId.get(parte.trabajadorId ?? '');
    if (!dato) return parte;
    const { tipoDePago, cobraLasUnidades, conAusencia } = dato;
    return { ...parte, tipoDePago, cobraLasUnidades, conAusencia };
  });
}

/** Quien ya tiene el día completo en otra jornada o novedad no se puede poner. */
export const tieneElDiaCompleto = (sugerida: PersonaSugerida): boolean => Number(sugerida.registrado) >= 1;

/** Un toque la pone con un día, otro con medio y el siguiente la quita. Con medio día ya registrado solo cabe otro medio. */
export function tocarPersona(
  partes: ParteEnEdicion[],
  sugerida: PersonaSugerida,
  mixto: 'tarea' | 'dia_y_tarea',
): ParteEnEdicion[] {
  const actual = partes.find((p) => p.trabajadorId === sugerida.trabajadorId);
  if (!actual) return tieneElDiaCompleto(sugerida) ? partes : [...partes, parteDeSugerida(sugerida, mixto)];
  if (actual.jornales === '1') return partes.map((p) => (p === actual ? { ...p, jornales: '0.5' } : p));
  return partes.filter((p) => p !== actual);
}

/**
 * Los de las últimas jornadas, ya marcados, solo si caben todos: si son más que las personas de la jornada no se puede
 * saber quiénes vinieron y no se marca a nadie.
 */
export function partesPropuestas(
  sugeridas: PersonaSugerida[],
  personas: number,
  mixto: 'tarea' | 'dia_y_tarea',
): ParteEnEdicion[] {
  const deAntes = sugeridas.filter((s) => s.estuvoEnLaUltima && !tieneElDiaCompleto(s));
  return deAntes.length > personas ? [] : deAntes.map((s) => parteDeSugerida(s, mixto));
}

/** Lo que falta (positivo) o sobra (negativo) para cuadrar con la jornada. */
export function loQueFalta(
  jornada: { personas: number; jornales: string; unidades: string | null },
  partes: ParteEnEdicion[],
): Cantidades {
  return {
    personas: jornada.personas - partes.length,
    jornales: enCentesimas(jornada.jornales) - partes.reduce((s, p) => s + enCentesimas(p.jornales), 0),
    unidades: enCentesimas(jornada.unidades ?? '') - partes.reduce((s, p) => s + enCentesimas(p.unidades), 0),
  };
}

function enPalabras(cantidades: [number, string, string][]): string {
  const partes = cantidades.map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`);
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : (partes[0] ?? '');
}

/** «Faltan 3 personas, 2.5 jornales y 14 caja» o «Cuadra». */
export function textoDeLoQueFalta(falta: Cantidades, unidad: string | null): string {
  const nombre = unidad ?? 'unidad';
  const lista = (signo: 1 | -1): [number, string, string][] => {
    const todas: [number, string, string][] = [
      [signo * falta.personas, 'persona', 'personas'],
      [(signo * falta.jornales) / 100, 'jornal', 'jornales'],
      [(signo * falta.unidades) / 100, `de ${nombre}`, `de ${nombre}`],
    ];
    return todas.filter(([n]) => n > 0);
  };
  const faltan = enPalabras(lista(1));
  const sobran = enPalabras(lista(-1));
  return [faltan && `Faltan ${faltan}`, sobran && `Sobran ${sobran}`].filter(Boolean).join('. ') || 'Cuadra';
}

export function cuadra(falta: Cantidades, partes: ParteEnEdicion[]): boolean {
  const enCero = falta.personas === 0 && falta.jornales === 0 && falta.unidades === 0;
  return enCero && partes.every((p) => unidadesValidas(p.unidades));
}

/**
 * Divide las unidades de la jornada entre las personas puestas, en partes iguales o según sus jornales; la última recibe
 * la diferencia para que la suma sea exacta.
 */
export function repartirUnidades(
  partes: ParteEnEdicion[],
  total: string,
  modo: 'partes_iguales' | 'segun_jornales',
): ParteEnEdicion[] {
  const centesimas = enCentesimas(total);
  const peso = (p: ParteEnEdicion) => (modo === 'segun_jornales' ? enCentesimas(p.jornales) : 1);
  const pesos = partes.reduce((s, p) => s + peso(p), 0);
  let repartido = 0;
  return partes.map((parte, i) => {
    const suyo = i === partes.length - 1 ? centesimas - repartido : Math.floor((centesimas * peso(parte)) / pesos);
    repartido += suyo;
    return { ...parte, unidades: suyo > 0 ? textoDeCentesimas(suyo) : '' };
  });
}

export const pideFormaDePago = (parte: ParteEnEdicion): boolean =>
  parte.tipoDePago === 'mixto' && parte.unidades.trim() !== '';

/** Lo que conviene saber de cada persona antes de guardar; nada de esto impide nada en el cliente. */
export function notasDeLaParte(parte: ParteEnEdicion, hayUnidades: boolean): string[] {
  const conUnidades = parte.unidades.trim() !== '';
  const control = conUnidades && !parte.cobraLasUnidades;
  const notas: [boolean, string][] = [
    [hayUnidades && parte.tipoDePago === 'destajo' && !conUnidades, 'Cobra por tarea: anótele unidades.'],
    [parte.tipoDePago === 'sueldo' && !control, 'Tiene sueldo: ya se le pagan sus días.'],
    [parte.tipoDePago === 'sueldo' && control, 'Tiene sueldo: las unidades quedan de control, no se pagan aparte.'],
    [
      parte.tipoDePago === 'jornal' && control,
      'Su condición no paga el concepto de la cuadrilla: las unidades quedan de control y se le paga el día.',
    ],
    [parte.conAusencia, 'Tiene una falta anotada ese día: revísela.'],
  ];
  return notas.filter(([aplica]) => aplica).map(([, texto]) => texto);
}

export function asistentesAEnviar(partes: ParteEnEdicion[]): PersonaDelReparto[] {
  return partes.map((parte) => ({
    ...(parte.nueva ? { personaNueva: personaAEnviar(parte.nueva) } : { trabajadorId: parte.trabajadorId! }),
    jornales: parte.jornales,
    unidades: textoONulo(parte.unidades),
    ...(pideFormaDePago(parte) ? { sePagaPor: parte.sePagaPor } : {}),
  }));
}

/**
 * Los errores del servidor de las personas nuevas, puestos como los de su tarjeta (`personas.N.campo`, con N entre las
 * nuevas). El servidor los manda así o como `asistentes.N.personaNueva.campo`.
 */
export function erroresDeLasNuevas(errores: Record<string, string>, partes: ParteEnEdicion[]): Record<string, string> {
  const nuevas = partes.flatMap((p, i) => (p.nueva ? [i] : []));
  const traducidos = Object.entries(errores).map(([campo, mensaje]) => {
    const hallado = /^asistentes\.(\d+)\.personaNueva\.(.+)$/.exec(campo);
    const posicion = hallado ? nuevas.indexOf(Number(hallado[1])) : -1;
    return [posicion < 0 ? campo : `personas.${posicion}.${hallado![2]}`, mensaje];
  });
  return Object.fromEntries(traducidos);
}
