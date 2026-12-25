import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { lugarInicial, lugarPropuesto } from './lugar-del-dia';
import type { DiaEnEdicion, PersonaDelDiaEnEdicion, RenglonEnEdicion, TarjetaEnEdicion } from './tipos-del-dia';
import { personaNueva, type PersonaEnEdicion } from '../trabajadores/edicion-de-alta-rapida';

export type * from './tipos-del-dia';

/** Las funciones de este archivo cambian el día en su sitio; no hay Vue aquí. */
export const diaVacio = (): DiaEnEdicion => ({ nadieTrabajo: false, causaComun: null, personas: [], tarjetas: [] });

export function personaDeLaLista(persona: api.PersonaDeLaPantalla): PersonaDelDiaEnEdicion {
  const { presente, prestado, nuevo, ...datos } = persona;
  return {
    ...datos,
    ...(nuevo ? { esNuevoEnLaFinca: true as const } : {}),
    ...(prestado ? { prestado: true as const } : {}),
    ref: persona.trabajadorId,
    // Quien ya tiene el día completo en otro lado no se marca solo: el servidor no lo aceptaría.
    situacion: presente && persona.yaAnotado < 1 ? 'presente' : null,
    medioDia: false,
    causa: null,
    horasExtra: '',
    nueva: null,
    primerDia: '',
    motivoDelPrimerDia: '',
    candado: null,
  };
}

/** La propuesta: la gente y las labores del último día, sin cantidades ni horas. */
export function diaPropuesto(pantalla: api.PantallaDelDia): DiaEnEdicion {
  const personas = pantalla.personas.map(personaDeLaLista);
  // El primer día se marca a mano: quien ya está anotado en otra parte queda al final.
  if (pantalla.ultimoConGente === null) personas.sort((a, b) => a.yaAnotado - b.yaAnotado);
  const presentes = new Set(personas.filter((p) => p.situacion === 'presente').map((p) => p.ref));
  const formas = new Map(pantalla.formas.map((f) => [f.formaDeLaborId, f]));
  const tarjetas = [...pantalla.tarjetas]
    .sort((a, b) => a.orden - b.orden)
    .filter((t) => formas.has(t.formaDeLaborId))
    .map((t, indice) => ({
      ...tarjetaNueva(indice + 1, formas.get(t.formaDeLaborId)!),
      dondeTexto: t.dondeTexto ?? '',
      ...lugarPropuesto(t, formas.get(t.formaDeLaborId)!, pantalla.siembras ?? []),
      modo: t.modoDeCantidad ?? formas.get(t.formaDeLaborId)!.cantidadPropuesta,
      renglones: t.personas.filter((ref) => presentes.has(ref)).map(renglonNuevo),
    }));
  return { ...diaVacio(), personas, tarjetas };
}

export const tarjetaNueva = (clave: number, forma: api.FormaDeLaPantalla): TarjetaEnEdicion => ({
  clave,
  formaDeLaborId: forma.formaDeLaborId,
  dondeTexto: '',
  modo: forma.cantidadPropuesta,
  total: '',
  renglones: [],
});

export const renglonNuevo = (ref: string): RenglonEnEdicion => ({ ref, parte: null, cantidad: '', horas: '' });

/** Al cambiar en cuántas labores está alguien, lo que se había partido a mano deja de valer. */
export function olvidarPartes(dia: DiaEnEdicion, refs: readonly string[]): void {
  for (const renglon of dia.tarjetas.flatMap((t) => t.renglones)) {
    if (refs.includes(renglon.ref)) renglon.parte = null;
  }
}

/** Con «Total del grupo», las cantidades de cada quien salen del reparto: si cambia el total o la gente, ya no valen. */
function vaciarReparto(tarjeta: TarjetaEnEdicion): void {
  if (tarjeta.modo !== 'total_del_grupo') return;
  for (const renglon of tarjeta.renglones) renglon.cantidad = '';
}

/** Lo que se escribe en la labor misma: dónde, cómo se cuenta y el total. */
export function escribirEnTarjeta(
  tarjeta: TarjetaEnEdicion,
  cambios: Partial<Pick<TarjetaEnEdicion, 'dondeTexto' | 'modo' | 'total'>>,
): void {
  const otroTotal = cambios.total !== undefined && cambios.total !== tarjeta.total;
  Object.assign(tarjeta, cambios);
  if (otroTotal) vaciarReparto(tarjeta);
}

/** Con otras horas, las partes que se habían elegido esa persona dejan de valer. */
export function escribirEnRenglon(
  dia: DiaEnEdicion,
  renglon: RenglonEnEdicion,
  cambios: Partial<Pick<RenglonEnEdicion, 'cantidad' | 'horas'>>,
): void {
  if (cambios.horas !== undefined && cambios.horas !== renglon.horas) olvidarPartes(dia, [renglon.ref]);
  Object.assign(renglon, cambios);
}

export const elegirParte = (renglon: RenglonEnEdicion, parte: number | null): void => void (renglon.parte = parte);

export function agregarTarjeta(
  dia: DiaEnEdicion,
  forma: api.FormaDeLaPantalla,
  siembras: readonly api.SiembraParaLabores[] = [],
): TarjetaEnEdicion {
  const clave = Math.max(0, ...dia.tarjetas.map((t) => t.clave)) + 1;
  const tarjeta = { ...tarjetaNueva(clave, forma), ...lugarInicial(forma, siembras) };
  dia.tarjetas.push(tarjeta);
  return tarjeta;
}

export const tieneCandado = (dia: DiaEnEdicion, tarjeta: TarjetaEnEdicion): boolean =>
  dia.personas.some((p) => p.candado !== null && tarjeta.renglones.some((r) => r.ref === p.ref));

export function quitarTarjeta(dia: DiaEnEdicion, clave: number): void {
  const quitada = dia.tarjetas.find((t) => t.clave === clave);
  if (!quitada || tieneCandado(dia, quitada)) return;
  olvidarPartes(
    dia,
    quitada.renglones.map((r) => r.ref),
  );
  dia.tarjetas = dia.tarjetas.filter((t) => t.clave !== clave);
}

/** Un toque pone a la persona en la labor y el siguiente la quita. */
export function tocarEnTarjeta(tarjeta: TarjetaEnEdicion, ref: string, dia?: DiaEnEdicion): void {
  if (dia) olvidarPartes(dia, [ref]);
  const esta = tarjeta.renglones.some((r) => r.ref === ref);
  tarjeta.renglones = esta ? tarjeta.renglones.filter((r) => r.ref !== ref) : [...tarjeta.renglones, renglonNuevo(ref)];
  vaciarReparto(tarjeta);
}

export const presentes = (dia: DiaEnEdicion): PersonaDelDiaEnEdicion[] =>
  dia.personas.filter((p) => p.situacion === 'presente');

export const tarjetasDe = (dia: DiaEnEdicion, ref: string): TarjetaEnEdicion[] =>
  dia.tarjetas.filter((t) => t.renglones.some((r) => r.ref === ref));

/** Las labores que se guardan: las que tienen gente y, si «nadie trabajó», ninguna. */
export const tarjetasQueViajan = (dia: DiaEnEdicion): TarjetaEnEdicion[] =>
  dia.nadieTrabajo ? [] : dia.tarjetas.filter((t) => t.renglones.length);

export const sinLabor = (dia: DiaEnEdicion): PersonaDelDiaEnEdicion[] =>
  presentes(dia).filter((p) => tarjetasDe(dia, p.ref).length === 0);

/** A quienes todavía se les puede dar labor: los que no tienen y no están ya en una planilla. */
export const porRepartir = (dia: DiaEnEdicion): PersonaDelDiaEnEdicion[] =>
  sinLabor(dia).filter((p) => p.candado === null);

/** «Todos los que quedan»: quienes vinieron y todavía no tienen ninguna labor. */
export function agregarLosQueQuedan(dia: DiaEnEdicion, tarjeta: TarjetaEnEdicion): void {
  const quedan = porRepartir(dia);
  if (!quedan.length) return;
  tarjeta.renglones.push(...quedan.map((p) => renglonNuevo(p.ref)));
  vaciarReparto(tarjeta);
}

/** Quien deja de estar presente sale de las labores y pierde lo que solo aplica a quien vino. */
export function marcar(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, situacion: api.SituacionDelDia): void {
  if (persona.candado !== null) return;
  persona.situacion = situacion;
  if (situacion === 'presente') return;
  persona.medioDia = false;
  persona.causa = null;
  persona.horasExtra = '';
  for (const tarjeta of tarjetasDe(dia, persona.ref)) {
    tarjeta.renglones = tarjeta.renglones.filter((r) => r.ref !== persona.ref);
    vaciarReparto(tarjeta);
  }
}

/** «No estaba ese día»: queda sin marcar y no viaja; al corregir, con eso sale del día. */
export function sacarDelDia(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion): void {
  if (persona.candado !== null) return;
  marcar(dia, persona, 'falto');
  olvidarPartes(dia, [persona.ref]);
  persona.situacion = null;
}

export function ponerMedioDia(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, medioDia: boolean): void {
  if (persona.candado !== null) return;
  marcar(dia, persona, 'presente');
  olvidarPartes(dia, [persona.ref]);
  persona.medioDia = medioDia;
  if (!medioDia) persona.causa = null;
}

/** Todos los presentes van de medio día: la siguiente pulsación los devuelve al día entero. */
export const todosDeMedioDia = (dia: DiaEnEdicion): boolean => {
  const vinieron = presentes(dia).filter((p) => p.candado === null);
  return vinieron.length > 0 && vinieron.every((p) => p.medioDia);
};

export function alternarMedioDiaParaTodos(dia: DiaEnEdicion): void {
  const medioDia = !todosDeMedioDia(dia);
  for (const persona of presentes(dia)) ponerMedioDia(dia, persona, medioDia);
}

/** Agrega a quien ya existe y no salió en la propuesta, presente; si ya está en la lista, solo lo marca. */
export function agregarPersona(dia: DiaEnEdicion, hallada: api.PersonaDeLaPantalla): void {
  const actual = dia.personas.find((p) => p.ref === hallada.trabajadorId);
  if (actual) marcar(dia, actual, 'presente');
  else dia.personas.push({ ...personaDeLaLista(hallada), situacion: 'presente' });
}

export interface Vecindad {
  departamentoCodigo: string | null;
  municipioCodigo: string | null;
}

/** Alguien sin ficha: viene marcado presente y con la vecindad de la finca; lo demás se escribe. */
export function agregarNueva(
  dia: DiaEnEdicion,
  { nombres, vecindad, horasDeJornada }: { nombres: string; vecindad: Vecindad; horasDeJornada: number },
): void {
  const nuevas = dia.personas.flatMap((p) => (p.nueva ? [p.nueva] : []));
  const clave = Math.max(0, ...nuevas.map((n) => n.clave)) + 1;
  const nueva = { ...personaNueva(clave, nuevas.at(-1)), nombres };
  nueva.departamentoCodigo ??= vecindad.departamentoCodigo;
  nueva.municipioCodigo ??= vecindad.municipioCodigo;
  dia.personas.push(personaSinFicha(nueva, horasDeJornada));
}

export const personaSinFicha = (nueva: PersonaEnEdicion, horasDeJornada: number): PersonaDelDiaEnEdicion => ({
  ref: `nueva-${nueva.clave}`,
  trabajadorId: null,
  nombre: '',
  codigo: '',
  situacion: 'presente',
  medioDia: false,
  causa: null,
  horasExtra: '',
  conSueldo: false,
  conAusencia: false,
  yaAnotado: 0,
  horasDeJornada,
  nueva,
  primerDia: '',
  motivoDelPrimerDia: '',
  candado: null,
});

export function quitarPersona(dia: DiaEnEdicion, ref: string): void {
  const persona = dia.personas.find((p) => p.ref === ref);
  if (persona) marcar(dia, persona, 'falto');
  dia.personas = dia.personas.filter((p) => p.ref !== ref);
}

/** Cómo se llama en pantalla, también mientras es nueva. */
export const nombreDe = (persona: PersonaDelDiaEnEdicion): string =>
  persona.nueva ? `${persona.nueva.nombres} ${persona.nueva.apellidos}`.trim() || 'Persona nueva' : persona.nombre;
