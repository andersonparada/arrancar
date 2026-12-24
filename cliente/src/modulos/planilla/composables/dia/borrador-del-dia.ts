import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { personaNueva } from '../trabajadores/edicion-de-alta-rapida';
import {
  diaPropuesto,
  personaSinFicha,
  renglonNuevo,
  type DiaEnEdicion,
  type PersonaDelDiaEnEdicion,
  type TarjetaEnEdicion,
} from './edicion-del-dia';
import { contenidoDelDia, quienesViajan } from './envio-del-dia';
import { porId, type Formas } from './reglas-del-dia';

/** El borrador es lo mismo que se guardaría, pero de una persona nueva solo su nombre (§7.6). */
export function contenidoDeBorrador(dia: DiaEnEdicion, formas: Formas): api.ContenidoDelDia {
  const contenido = contenidoDelDia({ dia, formas }, dia.nadieTrabajo ? [] : dia.tarjetas);
  const enviadas = quienesViajan(dia);
  return {
    ...contenido,
    personas: contenido.personas.map(({ primerDia, motivoDelPrimerDia, ...persona }, i) => {
      const { nueva } = enviadas[i]!;
      return nueva ? { ...persona, personaNueva: { nombres: nueva.nombres, apellidos: nueva.apellidos } } : persona;
    }),
  };
}

function anotada(persona: api.PersonaDelEnvio, base: PersonaDelDiaEnEdicion): PersonaDelDiaEnEdicion {
  return {
    ...base,
    situacion: persona.situacion,
    medioDia: persona.medioDia,
    causa: persona.causaDelDiaIncompleto,
    horasExtra: persona.horasExtra ?? '',
  };
}

function nuevaDelBorrador(persona: api.PersonaDelEnvio, horas: number): PersonaDelDiaEnEdicion {
  const clave = Number(persona.ref.replace('nueva-', '')) || 1;
  const { nombres, apellidos } = persona.personaNueva!;
  return anotada(persona, personaSinFicha({ ...personaNueva(clave), nombres, apellidos }, horas));
}

function tarjetaDelBorrador(tarjeta: api.TarjetaDelEnvio, clave: number): TarjetaEnEdicion {
  return {
    clave,
    formaDeLaborId: tarjeta.formaDeLaborId,
    dondeTexto: tarjeta.dondeTexto ?? '',
    modo: tarjeta.modoDeCantidad ?? 'por_persona',
    total: tarjeta.totalDelGrupo ?? '',
    renglones: tarjeta.renglones.map((r) => ({
      ...renglonNuevo(r.persona),
      parte: r.parte === null ? null : Number(r.parte),
      cantidad: r.cantidad ?? '',
      horas: r.horas ?? '',
    })),
  };
}

/** La causa más repetida vuelve a ser la de todos, para que se vea marcada y se pueda cambiar de un toque. */
export function conCausaComun(dia: DiaEnEdicion): DiaEnEdicion {
  const causas = dia.personas.flatMap((p) => p.causa ?? []);
  const veces = (causa: api.CausaDelDiaIncompleto) => causas.filter((c) => c === causa).length;
  const causaComun = [...causas].sort((a, b) => veces(b) - veces(a))[0] ?? null;
  const personas = dia.personas.map((p) => (p.causa === causaComun ? { ...p, causa: null } : p));
  return { ...dia, causaComun, personas };
}

/**
 * Vuelve a armar el día desde un borrador sobre lo que trae la pantalla (el servidor incluye en la lista a quien el
 * borrador traía). Las labores cuya forma ya no existe se dejan fuera.
 */
export function diaDelBorrador(pantalla: api.PantallaDelDia, contenido: api.ContenidoDelDia): DiaEnEdicion {
  const propuesto = diaPropuesto({ ...pantalla, tarjetas: [] });
  const lista = new Map<string, PersonaDelDiaEnEdicion>(
    propuesto.personas.map((p) => [p.ref, { ...p, situacion: null }]),
  );
  const formas = porId(pantalla.formas);
  const horas = pantalla.personas[0]?.horasDeJornada ?? 8;
  for (const persona of contenido.personas) {
    const base = lista.get(persona.ref);
    if (persona.personaNueva) lista.set(persona.ref, nuevaDelBorrador(persona, horas));
    else if (base) lista.set(persona.ref, anotada(persona, base));
  }
  const tarjetas = contenido.tarjetas
    .filter((t) => formas.has(t.formaDeLaborId))
    .map((t, i) => tarjetaDelBorrador({ ...t, renglones: t.renglones.filter((r) => lista.has(r.persona)) }, i + 1));
  const { nadieTrabajo } = contenido;
  return conCausaComun({ ...propuesto, nadieTrabajo, personas: [...lista.values()], tarjetas });
}
