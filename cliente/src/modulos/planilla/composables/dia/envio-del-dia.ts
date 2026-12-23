import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import { nombreDe, type DiaEnEdicion, type PersonaDelDiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';
import { malEscrito, numeroAEnviar } from './numeros-del-dia';
import { causaDe, estaIncompleto, sinCausa, vaPorHora, type Formas } from './reglas-del-dia';
import { tituloDeTarjeta } from './textos-del-dia';

interface Contexto {
  dia: DiaEnEdicion;
  formas: Formas;
}

/** Los que viajan: quienes tienen situación (un prestado sin marcar no), en el orden de la lista. */
export const quienesViajan = (dia: DiaEnEdicion): PersonaDelDiaEnEdicion[] =>
  dia.nadieTrabajo ? [] : dia.personas.filter((p) => p.situacion !== null);

function datosDe({ dia, formas }: Contexto, persona: PersonaDelDiaEnEdicion) {
  const presente = persona.situacion === 'presente';
  return {
    ref: persona.ref,
    situacion: persona.situacion!,
    medioDia: presente && persona.medioDia,
    causaDelDiaIncompleto: estaIncompleto(dia, persona, formas) ? causaDe(dia, persona) : null,
    horas: null,
    horasExtra: presente && !vaPorHora(dia, persona.ref, formas) ? numeroAEnviar(persona.horasExtra) : null,
  };
}

function personaDelEnvio(contexto: Contexto, persona: PersonaDelDiaEnEdicion): api.PersonaDelEnvio {
  const datos = datosDe(contexto, persona);
  if (!persona.nueva) return { ...datos, trabajadorId: persona.trabajadorId! };
  const { primerDia, motivoDelPrimerDia } = persona;
  return {
    ...datos,
    personaNueva: personaAEnviar(persona.nueva),
    ...(primerDia ? { primerDia, motivoDelPrimerDia: motivoDelPrimerDia.trim() || null } : {}),
  };
}

function tarjetaDelEnvio({ formas }: Contexto, tarjeta: TarjetaEnEdicion, orden: number): api.TarjetaDelEnvio {
  const forma = formas.get(tarjeta.formaDeLaborId)!;
  const esDestajo = forma.forma === 'destajo';
  const delGrupo = esDestajo && tarjeta.modo === 'total_del_grupo';
  return {
    formaDeLaborId: tarjeta.formaDeLaborId,
    orden,
    dondeTexto: tarjeta.dondeTexto.trim() || null,
    modoDeCantidad: esDestajo ? tarjeta.modo : null,
    totalDelGrupo: delGrupo ? numeroAEnviar(tarjeta.total) : null,
    cadaUnoEnLoSuyo: false,
    renglones: tarjeta.renglones.map((r) => ({
      persona: r.ref,
      parte: null,
      horas: forma.forma === 'hora' ? numeroAEnviar(r.horas) : null,
      cantidad: esDestajo && !delGrupo ? numeroAEnviar(r.cantidad) : null,
    })),
  };
}

/** Lo que se manda al guardar. Una labor sin nadie no viaja. */
export function contenidoDelDia(contexto: Contexto): api.ContenidoDelDia {
  const { dia } = contexto;
  return {
    nadieTrabajo: dia.nadieTrabajo,
    personas: quienesViajan(dia).map((p) => personaDelEnvio(contexto, p)),
    // Las labores se conservan en pantalla por si «nadie trabajó» fue un toque equivocado, pero no viajan.
    tarjetas: dia.nadieTrabajo
      ? []
      : dia.tarjetas.filter((t) => t.renglones.length).map((t, i) => tarjetaDelEnvio(contexto, t, i + 1)),
  };
}

function loMalEscrito({ dia, formas }: Contexto): string | null {
  for (const tarjeta of dia.tarjetas) {
    const textos = [tarjeta.total, ...tarjeta.renglones.flatMap((r) => [r.cantidad, r.horas])];
    if (textos.some(malEscrito)) {
      return `Revise los números de ${tituloDeTarjeta(formas.get(tarjeta.formaDeLaborId)!)}: se escriben como 12 o 12.50.`;
    }
  }
  const persona = dia.personas.find((p) => malEscrito(p.horasExtra));
  return persona ? `Revise las horas de más de ${nombreDe(persona)}.` : null;
}

function faltaLaHora({ dia, formas }: Contexto): string | null {
  const tarjeta = dia.tarjetas.find(
    (t) => formas.get(t.formaDeLaborId)?.forma === 'hora' && t.renglones.some((r) => !numeroAEnviar(r.horas)),
  );
  return tarjeta ? `Escriba cuántas horas en ${tituloDeTarjeta(formas.get(tarjeta.formaDeLaborId)!)}.` : null;
}

/** Lo que hay que arreglar antes de guardar, dicho para corregirlo; nulo si se puede. */
export function queImpideGuardar(contexto: Contexto): string | null {
  const { dia, formas } = contexto;
  if (dia.nadieTrabajo) return null;
  if (!quienesViajan(dia).length) return 'Marque quién vino, o diga que nadie trabajó.';
  const sinNombre = dia.personas.find((p) => p.nueva && !p.nueva.nombres.trim());
  if (sinNombre) return 'Escriba el nombre de la persona nueva o quítela.';
  if (sinCausa(dia, formas).length) return 'Diga por qué fue medio día.';
  return faltaLaHora(contexto) ?? loMalEscrito(contexto);
}

/** Los errores de una persona nueva, con la posición que entiende su formulario (`personas.N.campo`). */
export function erroresDeLasNuevasDelDia(
  errores: Record<string, string>,
  enviadas: readonly PersonaDelDiaEnEdicion[],
): Record<string, string> {
  const nuevas = enviadas.filter((p) => p.nueva);
  const salida: Record<string, string> = {};
  for (const [campo, mensaje] of Object.entries(errores)) {
    const hallado = /^personas\.(\d+)\.(?:personaNueva\.)?(\w+)$/.exec(campo);
    const posicion = hallado ? nuevas.indexOf(enviadas[Number(hallado[1])]!) : -1;
    if (posicion >= 0) salida[`personas.${posicion}.${hallado![2]}`] = mensaje;
  }
  return salida;
}
