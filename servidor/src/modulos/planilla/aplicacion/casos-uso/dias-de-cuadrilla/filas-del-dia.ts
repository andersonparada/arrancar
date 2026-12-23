import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DiaEscrito } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { conSueldo } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { NovedadDelPlan } from '../../../dominio/dias-de-cuadrilla/novedades-de-la-persona.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';
import { Novedad } from '../../../dominio/novedad.js';
import type { CondicionDelDia, FilaDeAsistencia, FilaDeRenglon, FilaDeTarjeta } from '../../puertos/puertos-de-dias.js';
import type { FormasDelDia } from './leer-para-guardar.js';

export const nuevoId = () => Identificador.nuevo().valor;

/** Diezmilésimas de día como texto de la base. */
const enDias = (parte: number) => (parte / DIA_ENTERO).toFixed(4);
const enCentesimas = (valor: number | null) => (valor === null ? null : deCentavos(valor));

export interface DatosDeLasFilas {
  escrito: DiaEscrito;
  dia: { empresaId: string; diaId: string; localidadId: string; grupoDePagoId: string };
  formas: FormasDelDia;
  condiciones: Map<string, CondicionDelDia>;
}

export function filasDeTarjetas({ escrito, dia, formas }: DatosDeLasFilas): FilaDeTarjeta[] {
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
      textoDelLugar: tarjeta.dondeTexto?.trim() || null,
    };
  });
}

export function filaDeAsistencia({ persona, partes }: PlanDeLaPersona, { dia }: DatosDeLasFilas): FilaDeAsistencia {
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
  };
}

function novedadDe(
  novedad: NovedadDelPlan,
  { asistencia, documento }: { asistencia: FilaDeAsistencia; documento: string },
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
    cantidad: clase === 'dias' ? (cantidad / DIA_ENTERO).toFixed(2) : deCentavos(cantidad),
    parteDelDia: parteDelDia === null ? null : enDias(parteDelDia),
    parteGarantizada: parteGarantizada === null ? null : enDias(parteGarantizada),
    asistenciaDelDiaId: asistencia.id,
    documentoDeOrigenId: documento,
  });
}

export interface FilasDeLaPersona {
  asistencia: FilaDeAsistencia;
  renglones: FilaDeRenglon[];
  novedades: Novedad[];
}

interface Enlaces {
  asistencia: FilaDeAsistencia;
  ids: string[];
  tarjetas: FilaDeTarjeta[];
  novedades: Novedad[];
}

function renglonesDe(plan: PlanDeLaPersona, datos: DatosDeLasFilas, de: Enlaces): FilaDeRenglon[] {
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
      novedadId: pagada === null ? null : de.novedades[pagada]!.id.valor,
    };
  });
}

/** La asistencia, sus renglones y sus novedades, ya enlazados entre sí. */
export function filasDeLaPersona(
  plan: PlanDeLaPersona,
  tarjetas: FilaDeTarjeta[],
  datos: DatosDeLasFilas,
): FilasDeLaPersona {
  const asistencia = filaDeAsistencia(plan, datos);
  const ids = plan.persona.renglones.map(() => nuevoId());
  const novedades = plan.novedades.map((novedad) => {
    const documento = novedad.renglon === null ? asistencia.id : ids[novedad.renglon]!;
    return novedadDe(novedad, { asistencia, documento }, datos);
  });
  return { asistencia, novedades, renglones: renglonesDe(plan, datos, { asistencia, ids, tarjetas, novedades }) };
}
