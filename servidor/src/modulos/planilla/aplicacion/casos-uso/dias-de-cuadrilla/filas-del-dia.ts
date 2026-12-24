import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DiaEscrito } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { precioQueFalta } from '../../../dominio/dias-de-cuadrilla/pendientes-del-dia.js';
import { conSueldo } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { EstimadoDelRenglon } from '../../../dominio/dias-de-cuadrilla/estimado-de-los-renglones.js';
import type { NovedadDelPlan } from '../../../dominio/dias-de-cuadrilla/novedades-de-la-persona.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import { Novedad } from '../../../dominio/novedad.js';
import type * as filas from '../../puertos/puertos-de-dias.js';
import type { FormasDelDia } from './leer-para-guardar.js';

export const nuevoId = () => Identificador.nuevo().valor;

/** Diezmilésimas de día como texto de la base. */
const enDias = (parte: number) => (parte / DIA_ENTERO).toFixed(4);
/** Los días de una novedad: dos decimales, y hasta cuatro cuando la parte no cabe en dos (nunca se redondea). */
const diasExactos = (parte: number) => enDias(parte).replace(/0{1,2}$/, '');
const enCentesimas = (valor: number | null) => (valor === null ? null : deCentavos(valor));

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

/** Trabajo general guarda lo escrito; lo de una siembra, su lugar, y el texto se le pone antes de guardar. */
function lugarDe({
  dondeTexto,
  lugar,
}: DiaEscrito['tarjetas'][number]): Pick<filas.FilaDeTarjeta, 'textoDelLugar' | 'lugar' | 'moduloDeRubro'> {
  if (!lugar?.cicloId) return { textoDelLugar: dondeTexto?.trim() || null, lugar: null, moduloDeRubro: null };
  const { cicloId, lugares = [] } = lugar;
  return { textoDelLugar: null, lugar: { cicloId, lugares }, moduloDeRubro: 'cultivos' };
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

export function filaDeAsistencia(
  { persona, partes }: PlanDeLaPersona,
  { dia, altas }: DatosDeLasFilas,
): filas.FilaDeAsistencia {
  const trabajada = partes?.trabajada ?? 0;
  const incompleto = persona.situacion === 'presente' && trabajada < DIA_ENTERO;
  return {
    ...dia,
    id: nuevoId(),
    trabajadorId: persona.trabajadorId,
    situacion: persona.situacion,
    parte: enDias(trabajada),
    /** Ante la duda no se reduce lo que se debe: sin causa escrita es `empresa`. */
    causaDelDiaIncompleto: incompleto ? (persona.causa ?? 'empresa') : null,
    horas: partes ? enCentesimas(persona.horas) : null,
    horasExtra: partes ? enCentesimas(persona.horasExtra) : null,
    conSueldo: conSueldo(persona),
    altaEnElDia: altas.has(persona.trabajadorId),
  };
}

function novedadDe(
  novedad: NovedadDelPlan,
  { asistencia, documento }: { asistencia: filas.FilaDeAsistencia; documento: string },
  { escrito, dia, condiciones }: DatosDeLasFilas,
): Novedad {
  const { trabajadorId } = asistencia;
  const { localidadId, grupoDePagoId } = condiciones.get(trabajadorId)!;
  const { clase, conceptoId, precio, cantidad, parteDelDia, parteGarantizada } = novedad;
  return Novedad.delDiaDeCuadrilla(Identificador.desde(dia.empresaId), {
    trabajadorId,
    localidadId,
    grupoDePagoId,
    fecha: escrito.fecha,
    clase,
    conceptoId,
    precio,
    cantidad: clase === 'dias' ? diasExactos(cantidad) : deCentavos(cantidad),
    parteDelDia: parteDelDia === null ? null : enDias(parteDelDia),
    parteGarantizada: parteGarantizada === null ? null : enDias(parteGarantizada),
    asistenciaDelDiaId: asistencia.id,
    documentoDeOrigenId: documento,
  });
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
    return novedadDe(novedad, { asistencia, documento }, datos);
  });
  const renglones = renglonesDe(plan, datos, { asistencia, ids, tarjetas, novedades });
  return { asistencia, novedades, renglones, revisiones: revisionesDe(plan, asistencia, datos) };
}
