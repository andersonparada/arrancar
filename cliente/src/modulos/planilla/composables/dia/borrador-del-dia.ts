import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { personaNueva } from '../trabajadores/edicion-de-alta-rapida';
import { conCausaComun } from './causa-comun';
import { aplicarHorario } from './horario-del-dia';
import { extraPorGuardar, recuperarLasHoras } from './horas-al-cambiar-el-horario';
import { diaGuardadoEnEdicion, formasDelDia } from './dia-guardado';
import {
  diaPropuesto,
  personaSinFicha,
  renglonNuevo,
  type DiaEnEdicion,
  type PersonaDelDiaEnEdicion,
  type TarjetaEnEdicion,
} from './edicion-del-dia';
import { contenidoDelDia, quienesViajan } from './envio-del-dia';
import { lugarDelBorrador } from './lugar-del-dia';
import { porId, vaPorHora, type Formas } from './reglas-del-dia';
import { sobreLasGuardadas } from './tarjetas-del-borrador';

/** El borrador es lo mismo que se guardaría, pero de una persona nueva solo su nombre (§7.6). */
export function contenidoDeBorrador(dia: DiaEnEdicion, formas: Formas): api.ContenidoDelDia {
  const contenido = contenidoDelDia({ dia, formas }, dia.nadieTrabajo ? [] : dia.tarjetas);
  const enviadas = quienesViajan(dia);
  return {
    ...contenido,
    personas: contenido.personas.map(({ primerDia, motivoDelPrimerDia, ...persona }, i) => {
      const { nueva } = enviadas[i]!;
      const escrita = vaPorHora(dia, persona.ref, formas) ? null : extraPorGuardar(enviadas[i]!);
      return {
        ...persona,
        ...(escrita && { extraEscrita: escrita }),
        ...(nueva && { personaNueva: { nombres: nueva.nombres, apellidos: nueva.apellidos } }),
      };
    }),
  };
}

function anotada(persona: api.PersonaDelEnvio, base: PersonaDelDiaEnEdicion): PersonaDelDiaEnEdicion {
  return {
    ...base,
    situacion: persona.situacion,
    medioDia: persona.medioDia,
    unasHoras: persona.horas,
    causa: persona.causaDelDiaIncompleto,
    horasExtra: persona.horasExtra ?? '',
    ...(persona.extraEscrita && { extraEscrita: { ...persona.extraEscrita } }),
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
    ...lugarDelBorrador(tarjeta),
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

/** Sobre qué se vuelve a armar: el día guardado si se está corrigiendo (todos sin marcar, salvo lo bloqueado) o nada. */
function baseDelDia(pantalla: api.PantallaDelDia, guardado: api.DiaGuardado | null): DiaEnEdicion {
  const base = guardado ? diaGuardadoEnEdicion(pantalla, guardado) : diaPropuesto({ ...pantalla, tarjetas: [] });
  const personas = base.personas.map((p) =>
    p.candado === null ? { ...p, situacion: null } : { ...p, causa: p.causa ?? base.causaComun },
  );
  return { ...base, personas };
}

function personasDelBorrador(base: DiaEnEdicion, contenido: api.ContenidoDelDia, horas: number) {
  const lista = new Map<string, PersonaDelDiaEnEdicion>(base.personas.map((p) => [p.ref, p]));
  for (const persona of contenido.personas) {
    const actual = lista.get(persona.ref);
    if (persona.personaNueva) lista.set(persona.ref, nuevaDelBorrador(persona, horas));
    else if (actual && actual.candado === null) lista.set(persona.ref, anotada(persona, actual));
  }
  return lista;
}

/** En un día nuevo manda el horario fijado hoy; si no lo hay, o al corregir, lo que traía el borrador. */
function horarioDelBorrador(
  { horario }: api.PantallaDelDia,
  { horasDelDiaCorto }: api.ContenidoDelDia,
  guardado: api.DiaGuardado | null,
): string | null {
  if (!guardado && horario && horario.modo !== 'se_pregunta') return horario.horas;
  return horasDelDiaCorto ?? null;
}

/**
 * Vuelve a armar el día desde un borrador sobre lo que trae la pantalla (el servidor incluye en la lista a quien el
 * borrador traía). En una corrección se arma sobre el día guardado, que puede usar labores hoy inactivas y tener gente ya
 * en una planilla. Las labores cuya forma ya no existe se dejan fuera.
 */
export function diaDelBorrador(
  pantalla: api.PantallaDelDia,
  contenido: api.ContenidoDelDia,
  guardado: api.DiaGuardado | null = null,
): DiaEnEdicion {
  const base = baseDelDia(pantalla, guardado);
  const lista = personasDelBorrador(base, contenido, pantalla.personas[0]?.horasDeJornada ?? 8);
  const formas = porId(formasDelDia(pantalla, guardado));
  const escritas = contenido.tarjetas
    .filter((t) => formas.has(t.formaDeLaborId))
    .map((t, i) => tarjetaDelBorrador({ ...t, renglones: t.renglones.filter((r) => lista.has(r.persona)) }, i + 1));
  const tarjetas = guardado ? sobreLasGuardadas(escritas, base) : escritas;
  const { nadieTrabajo } = contenido;
  const horas = horarioDelBorrador(pantalla, contenido, guardado);
  const armado = conCausaComun(
    { ...base, causaComun: null, nadieTrabajo, personas: [...lista.values()], tarjetas },
    horas,
  );
  const conHorario = aplicarHorario(armado, horas);
  recuperarLasHoras(conHorario);
  return conHorario;
}
