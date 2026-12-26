import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { conCausaComun } from './causa-comun';
import { aplicarHorario } from './horario-del-dia';
import * as edicion from './edicion-del-dia';
import { partesElegidas } from './partes-guardadas';

const JORNADA_COMUN = 8;

/** «3133.00» se escribe «3133»: así se corrige sin borrar decimales. */
const sinCerosDeSobra = (numero: string | null): string => numero?.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1') ?? '';

const candadoDe = ({ enPlanilla }: api.PersonaGuardada): string | null =>
  enPlanilla ? `En la planilla del ${formatearFecha(enPlanilla.desde)} al ${formatearFecha(enPlanilla.hasta)}` : null;

const descansoDe = (propuesta: api.PersonaDeLaPantalla | undefined) => ({
  ...(propuesta?.descanso ? { descanso: propuesta.descanso } : {}),
  ...(propuesta?.asueto ? { asueto: propuesta.asueto } : {}),
});

/** ¿Todo lo suyo que ocupa el día va por hora? Entonces «medio día» lo dicen sus horas, no una marca. */
const soloPorHora = (dia: api.DiaGuardado, ref: string): boolean => {
  const suyos = dia.tarjetas.flatMap((t) => t.renglones.filter((r) => r.persona === ref));
  return suyos.length > 0 && suyos.every((r) => r.horas !== null);
};

function personaGuardada(
  guardada: api.PersonaGuardada,
  dia: api.DiaGuardado,
  propuesta: api.PersonaDeLaPantalla | undefined,
): edicion.PersonaDelDiaEnEdicion {
  return {
    ref: guardada.trabajadorId,
    trabajadorId: guardada.trabajadorId,
    ...{ nombre: guardada.nombre, codigo: guardada.codigo },
    situacion: guardada.situacion,
    medioDia: guardada.medioDia && !soloPorHora(dia, guardada.trabajadorId),
    unasHoras: guardada.horas === null ? null : sinCerosDeSobra(guardada.horas),
    causa: guardada.causaDelDiaIncompleto,
    horasExtra: sinCerosDeSobra(guardada.horasExtra),
    conSueldo: guardada.conSueldo,
    conAusencia: propuesta?.conAusencia ?? false,
    ...descansoDe(propuesta),
    // Lo que ya tiene es este mismo día: no se cuenta dos veces.
    yaAnotado: 0,
    horasDeJornada: propuesta?.horasDeJornada ?? JORNADA_COMUN,
    nueva: null,
    primerDia: '',
    motivoDelPrimerDia: '',
    candado: candadoDe(guardada),
  };
}

function personasDe(pantalla: api.PantallaDelDia, dia: api.DiaGuardado): edicion.PersonaDelDiaEnEdicion[] {
  const propuestas = new Map(pantalla.personas.map((p) => [p.trabajadorId, p]));
  const guardadas = dia.personas.map((p) => personaGuardada(p, dia, propuestas.get(p.trabajadorId)));
  const estan = new Set(guardadas.map((p) => p.ref));
  // Las demás de la propuesta quedan sin marcar, para poder agregarlas.
  const demas = pantalla.personas
    .filter((p) => !estan.has(p.trabajadorId))
    .map((p) => ({ ...edicion.personaDeLaLista(p), situacion: null }));
  return [...guardadas, ...demas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function tarjetaGuardada(
  guardada: api.TarjetaGuardada,
  posicion: number,
  elegida: ReturnType<typeof partesElegidas>,
): edicion.TarjetaEnEdicion {
  return {
    clave: posicion + 1,
    formaDeLaborId: guardada.formaDeLaborId,
    dondeTexto: guardada.dondeTexto ?? '',
    // Se reenvía tal cual: sin él, el servidor toma la labor como trabajo general y anula la de Cultivos.
    ...(guardada.lugar ? { lugar: guardada.lugar } : {}),
    ...(guardada.general ? { general: true as const } : {}),
    modo: guardada.modoDeCantidad ?? 'por_persona',
    total: sinCerosDeSobra(guardada.totalDelGrupo),
    renglones: guardada.renglones.map((r) => ({
      ref: r.persona,
      parte: elegida(posicion, r.persona),
      // Con «Total del grupo» es lo que repartió el servidor: se conserva para pasar a «Cada uno lo suyo» (§6.8).
      cantidad: sinCerosDeSobra(r.cantidad),
      horas: sinCerosDeSobra(r.horas),
    })),
  };
}

/** El día guardado, listo para corregirlo con la misma pantalla. */
export function diaGuardadoEnEdicion(pantalla: api.PantallaDelDia, dia: api.DiaGuardado): edicion.DiaEnEdicion {
  const guardadas = [...dia.tarjetas].sort((a, b) => a.orden - b.orden);
  const elegida = partesElegidas(dia, guardadas);
  const armado = {
    nadieTrabajo: dia.nadieTrabajo,
    causaComun: null,
    personas: personasDe(pantalla, dia),
    tarjetas: guardadas.map((t, i) => tarjetaGuardada(t, i, elegida)),
  };
  const enEdicion = conCausaComun(armado, dia.horasDelDiaCorto);
  return aplicarHorario(enEdicion, dia.horasDelDiaCorto);
}

const formaDe = (tarjeta: api.TarjetaGuardada): api.FormaDePago => {
  if (tarjeta.modoDeCantidad) return 'destajo';
  return tarjeta.renglones.some((r) => r.horas !== null) ? 'hora' : 'dia';
};

/** Las formas que la pantalla ofrece más las que el día ya usaba y hoy no se ofrecen (una labor inactiva). */
export function formasDelDia(pantalla: api.PantallaDelDia, dia: api.DiaGuardado | null): api.FormaDeLaPantalla[] {
  const ofrecidas = new Set(pantalla.formas.map((f) => f.formaDeLaborId));
  const viejas = (dia?.tarjetas ?? [])
    .filter((t) => !ofrecidas.has(t.formaDeLaborId))
    .map((t) => ({
      formaDeLaborId: t.formaDeLaborId,
      labor: t.descripcion,
      variante: null,
      forma: formaDe(t),
      unidad: null,
      seSumaAlDia: false,
      cantidadPropuesta: t.modoDeCantidad ?? 'por_persona',
      tienePrecio: true,
    }));
  return [...pantalla.formas, ...viejas];
}

const NOMBRES_DE_SITUACION = {
  presente: 'vino',
  falto: 'faltó',
  permiso: 'pidió permiso',
  no_le_tocaba: 'no le tocaba',
} as const;

const comoVino = (p: api.PersonaGuardada) => {
  if (p.horas !== null) return `vino ${sinCerosDeSobra(p.horas)} h`;
  return p.situacion === 'presente' && p.medioDia ? 'medio día' : NOMBRES_DE_SITUACION[p.situacion];
};

const cantidadDe = (r: api.TarjetaGuardada['renglones'][number]) => {
  if (r.cantidad !== null) return ` ${Number(r.cantidad)}`;
  if (r.horas !== null) return ` ${Number(r.horas)} h`;
  return r.pendiente ? ' (pendiente)' : '';
};

/** Lo que quedó guardado, en líneas: para leerlo sin poder cambiarlo o compararlo con lo que se está escribiendo. */
export function lineasDelDia(dia: api.DiaGuardado): { personas: string[]; labores: string[] } {
  const nombres = new Map(dia.personas.map((p) => [p.trabajadorId, p.nombre]));
  return {
    personas: dia.personas.map((p) => `${p.nombre}: ${comoVino(p)}`),
    labores: dia.tarjetas.map((t) => {
      const gente = t.renglones.map((r) => `${nombres.get(r.persona) ?? ''}${cantidadDe(r)}`);
      const total = t.totalDelGrupo ? ` (total ${Number(t.totalDelGrupo)})` : '';
      return `${t.descripcion}${total}: ${gente.join(', ')}`;
    }),
  };
}

/**
 * ¿Se puede escribir en la pantalla? Un día nuevo, sí (salvo que ya haya jornada); uno guardado, solo con permiso de
 * editar y si quien abre ve a todas sus personas (si no, lo que no ve se borraría).
 */
export function seEscribe(pantalla: api.PantallaDelDia, dia: api.DiaGuardado | null, puedeEditar: boolean): boolean {
  if (!pantalla.diaId) return !pantalla.hayJornada;
  return Boolean(dia) && puedeEditar && dia!.personasQueNoVe === 0;
}
