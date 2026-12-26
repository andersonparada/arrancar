import type { DiaEscrito } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { parteDeLaJornada } from '../../../dominio/dias-de-cuadrilla/dia-corto.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { precioQueFalta } from '../../../dominio/dias-de-cuadrilla/pendientes-del-dia.js';
import { conSueldo } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { EstimadoDelRenglon } from '../../../dominio/dias-de-cuadrilla/estimado-de-los-renglones.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import type { Novedad } from '../../../dominio/novedad.js';
import type * as filas from '../../puertos/puertos-de-dias.js';
import type { FormasDelDia } from './leer-para-guardar.js';
import { enCentesimas, enDias, novedadDelDia, nuevoId } from './novedad-del-dia.js';

export { nuevoId };

export interface DatosDeLasFilas {
  escrito: DiaEscrito;
  dia: { empresaId: string; diaId: string; localidadId: string; grupoDePagoId: string };
  formas: FormasDelDia;
  condiciones: Map<string, filas.CondicionDelDia>;
  /** Quienes se dieron de alta con este día. */
  altas: Set<string>;
  /** El costo estimado de los renglones de cada persona, en su orden. */
  estimados: Map<string, EstimadoDelRenglon[]>;
}

type ColumnasDelLugar = Pick<filas.FilaDeTarjeta, 'textoDelLugar' | 'lugar' | 'moduloDeRubro' | 'generalElegido'>;

/** Trabajo general guarda lo escrito; lo de una siembra, su lugar, y el texto se le pone antes de guardar. */
function lugarDe({ dondeTexto, lugar, general }: DiaEscrito['tarjetas'][number]): ColumnasDelLugar {
  const textoDelLugar = dondeTexto?.trim() || null;
  if (!lugar?.cicloId) {
    // Con `cicloId` nulo todavía falta decir dónde: eso no es haber escogido el trabajo general.
    return { textoDelLugar, lugar: null, moduloDeRubro: null, generalElegido: !lugar && general === true };
  }
  const { cicloId, lugares = [] } = lugar;
  return { textoDelLugar: null, lugar: { cicloId, lugares }, moduloDeRubro: 'cultivos', generalElegido: false };
}

export function filasDeTarjetas({ escrito, dia, formas }: DatosDeLasFilas): filas.FilaDeTarjeta[] {
  return escrito.tarjetas.map((tarjeta) => {
    const { labor, forma, unidad } = formas.formas.get(tarjeta.formaDeLaborId)!;
    const como = { dia: 'por día', hora: 'por hora', destajo: `por ${unidad}` }[forma];
    return {
      ...dia,
      id: nuevoId(),
      formaDeLaborId: tarjeta.formaDeLaborId,
      orden: tarjeta.orden,
      cadaUnoEnLoSuyo: tarjeta.cadaUnoEnLoSuyo,
      modoDeCantidad: tarjeta.modoDeCantidad,
      totalDelGrupo: tarjeta.totalDelGrupo,
      descripcion: `${labor} · ${como}`,
      ...lugarDe(tarjeta),
    };
  });
}

type ColumnasDelDia = Pick<
  filas.FilaDeAsistencia,
  'parte' | 'causaDelDiaIncompleto' | 'parteDeLaJornada' | 'porHoraSoloMinimo'
>;

/** Ante la duda no se reduce lo que se debe: sin causa escrita es `empresa`. */
function causaDe({ persona }: PlanDeLaPersona, trabajada: number, delDiaCorto: boolean) {
  if (persona.situacion === 'presente' && trabajada < DIA_ENTERO) return persona.causa ?? 'empresa';
  return delDiaCorto ? 'horario_normal' : null;
}

/** La proporción del día corto contra la jornada y cómo se paga ahí a quien va por hora. */
function delDiaCorto({
  persona,
  partes,
}: PlanDeLaPersona): Pick<ColumnasDelDia, 'parteDeLaJornada' | 'porHoraSoloMinimo'> {
  const deLaJornada = partes ? parteDeLaJornada(persona) : null;
  if (deLaJornada === null) return { parteDeLaJornada: null, porHoraSoloMinimo: false };
  return { parteDeLaJornada: enDias(deLaJornada), porHoraSoloMinimo: persona.porHoraSoloMinimo === true };
}

/** La parte trabajada, por qué no fue entera y, en el día corto, cuánto pesa contra la jornada. */
function delDia(plan: PlanDeLaPersona): ColumnasDelDia {
  const trabajada = plan.partes?.trabajada ?? 0;
  const corto = delDiaCorto(plan);
  const causaDelDiaIncompleto = causaDe(plan, trabajada, corto.parteDeLaJornada !== null);
  return { ...corto, parte: enDias(trabajada), causaDelDiaIncompleto };
}

export function filaDeAsistencia(plan: PlanDeLaPersona, { dia, altas }: DatosDeLasFilas): filas.FilaDeAsistencia {
  const { persona, partes } = plan;
  return {
    ...dia,
    ...delDia(plan),
    id: nuevoId(),
    trabajadorId: persona.trabajadorId,
    situacion: persona.situacion,
    horas: partes ? enCentesimas(persona.horas) : null,
    horasExtra: partes ? enCentesimas(persona.horasExtra) : null,
    conSueldo: conSueldo(persona),
    altaEnElDia: altas.has(persona.trabajadorId),
  };
}

export interface FilasDeLaPersona {
  asistencia: filas.FilaDeAsistencia;
  renglones: filas.FilaDeRenglon[];
  novedades: Novedad[];
  revisiones: filas.FilaDeRevision[];
}

interface Enlaces {
  asistencia: filas.FilaDeAsistencia;
  ids: string[];
  tarjetas: filas.FilaDeTarjeta[];
  novedades: Novedad[];
}

function estimadoDe(
  { estimados }: DatosDeLasFilas,
  { trabajadorId, posicion }: { trabajadorId: string; posicion: number },
): Pick<filas.FilaDeRenglon, 'importeEstimado' | 'complementoEstimado'> {
  const { importe, complemento } = estimados.get(trabajadorId)![posicion]!;
  return { importeEstimado: enCentesimas(importe), complementoEstimado: enCentesimas(complemento) };
}

function renglonesDe(plan: PlanDeLaPersona, datos: DatosDeLasFilas, de: Enlaces): filas.FilaDeRenglon[] {
  return plan.persona.renglones.map((renglon, i) => {
    const { forma, unidad, usaJornalDeLaPersona } = renglon.deLaForma;
    const pagada = plan.pagaA[i] ?? null;
    return {
      ...datos.dia,
      id: de.ids[i]!,
      tarjetaId: de.tarjetas[renglon.tarjeta]!.id,
      asistenciaId: de.asistencia.id,
      trabajadorId: de.asistencia.trabajadorId,
      parte: enDias(plan.partes!.partes[i]!),
      horas: enCentesimas(renglon.horas),
      cantidad: enCentesimas(renglon.cantidad),
      forma,
      unidad,
      usaJornalDeLaPersona,
      precio: renglon.precio?.precio ?? null,
      precioDeLaborId: renglon.precio?.id ?? null,
      precioPendiente: precioQueFalta(plan.persona, renglon) !== null,
      novedadId: pagada === null ? null : de.novedades[pagada]!.id.valor,
      ...estimadoDe(datos, { trabajadorId: de.asistencia.trabajadorId, posicion: i }),
    };
  });
}

function revisionesDe(
  { revisiones }: PlanDeLaPersona,
  asistencia: filas.FilaDeAsistencia,
  { dia }: DatosDeLasFilas,
): filas.FilaDeRevision[] {
  return revisiones.map(({ causa, horas }) => ({
    ...dia,
    id: nuevoId(),
    asistenciaId: asistencia.id,
    trabajadorId: asistencia.trabajadorId,
    causa,
    horas: enCentesimas(horas),
  }));
}

/** La asistencia, sus renglones y sus novedades, ya enlazados entre sí. */
export function filasDeLaPersona(
  plan: PlanDeLaPersona,
  tarjetas: filas.FilaDeTarjeta[],
  datos: DatosDeLasFilas,
): FilasDeLaPersona {
  const asistencia = filaDeAsistencia(plan, datos);
  const ids = plan.persona.renglones.map(() => nuevoId());
  const novedades = plan.novedades.map((novedad) => {
    const documento = novedad.renglon === null ? asistencia.id : ids[novedad.renglon]!;
    const ubicacion = datos.condiciones.get(asistencia.trabajadorId)!;
    const de = { asistencia, documento, ubicacion, fecha: datos.escrito.fecha, empresaId: datos.dia.empresaId };
    return novedadDelDia(novedad, de);
  });
  const renglones = renglonesDe(plan, datos, { asistencia, ids, tarjetas, novedades });
  return { asistencia, novedades, renglones, revisiones: revisionesDe(plan, asistencia, datos) };
}
