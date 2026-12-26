import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { completarPendientes, type PersonaGuardada } from '../../../dominio/dias-de-cuadrilla/completar-pendientes.js';
import { precioQueRige, type PrecioVigente } from '../../../dominio/reglas-de-precio.js';
import type { Novedad } from '../../../dominio/novedad.js';
import type * as atencion from '../../puertos/puertos-de-atencion.js';
import type { ConsultasDeDias, CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import type { ConsultasDeJornadas } from '../../puertos/puertos-de-cuadrillas.js';
import type { RepositorioDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { RepositorioDePrecios } from '../../puertos/puertos-de-labores.js';
import type { RecalcularEstimados } from '../dias-de-cuadrilla/recalcular-estimados.js';
import { personaGuardada } from '../dias-de-cuadrilla/persona-guardada.js';
import { novedadDelDia } from '../dias-de-cuadrilla/novedad-del-dia.js';

const POR_PARTES = 500;

export interface DependenciasDeCompletar {
  pendientes: atencion.PendientesDePrecio;
  consultas: Pick<ConsultasDeDias, 'condiciones' | 'conceptosDelDia'>;
  precios: Pick<RepositorioDePrecios, 'vigentes'>;
  novedades: Pick<RepositorioDeNovedades, 'agregarVarias' | 'bloquearPersonas'>;
  jornadas: Pick<ConsultasDeJornadas, 'planillasDeLaFecha'>;
  estimados: Pick<RecalcularEstimados, 'ejecutar'>;
}

export interface Completado {
  /** Renglones que recibieron su precio. */
  renglones: number;
  /** Los que siguen pendientes donde el usuario no ve. */
  sinVer: number;
  /** Alguna de las fechas completadas ya tiene su planilla cerrada. */
  enPlanillaCerrada: boolean;
}

export interface FormaYFecha {
  formaDeLaborId: string;
  desde: string;
}

interface Lote {
  novedades: Novedad[];
  renglones: atencion.RenglonResuelto[];
}

const partes = <T>(lista: T[]) =>
  Array.from({ length: Math.ceil(lista.length / POR_PARTES) }, (_, i) =>
    lista.slice(i * POR_PARTES, (i + 1) * POR_PARTES),
  );

interface ParaCompletar {
  asistencia: atencion.AsistenciaPorCompletar;
  condicion: CondicionDelDia;
  precio: PrecioVigente;
  conceptos: { jornal: string; horasExtra: string };
  empresaId: string;
}

/** Las posiciones de los renglones que esperan el precio de esa forma. */
const queEsperan = ({ renglones }: atencion.AsistenciaPorCompletar, formaDeLaborId: string): Set<number> =>
  new Set(
    renglones.flatMap((r, i) =>
      r.precioPendiente && r.formaDeLaborId === formaDeLaborId && !r.deLaForma.usaJornalDeLaPersona ? [i] : [],
    ),
  );

/** Lo guardado, con el precio que ahora rige en los renglones que lo esperaban. */
function guardadaDe(para: ParaCompletar, cuales: ReadonlySet<number>): PersonaGuardada {
  const { asistencia, condicion, precio, conceptos } = para;
  const guardada = personaGuardada(asistencia, condicion, conceptos.jornal);
  return { ...guardada, renglones: guardada.renglones.map((r, i) => (cuales.has(i) ? { ...r, precio } : r)) };
}

/** Las novedades de una persona y lo que queda escrito en sus renglones; en asueto o descanso no nace ninguna. */
function completarUna(para: ParaCompletar, formaDeLaborId: string): Lote {
  const { asistencia, condicion, precio, conceptos, empresaId } = para;
  const cuales = queEsperan(asistencia, formaDeLaborId);
  const plan = asistencia.enDescanso
    ? { novedades: [], pagaA: [] }
    : completarPendientes(guardadaDe(para, cuales), conceptos, cuales);
  const de = { asistencia, fecha: asistencia.fecha, empresaId, ubicacion: condicion };
  const novedades = plan.novedades.map((n) =>
    novedadDelDia(n, { ...de, documento: asistencia.renglones[n.renglon!]!.id }),
  );
  const renglones = [...cuales].map((i) => {
    const pagada = plan.pagaA[i] ?? null;
    return {
      id: asistencia.renglones[i]!.id,
      precio: precio.precio,
      precioDeLaborId: precio.id,
      novedadId: pagada === null ? null : novedades[pagada]!.id.valor,
    };
  });
  return { novedades, renglones };
}

export class CompletarPendientesDePrecio {
  constructor(private readonly dependencias: DependenciasDeCompletar) {}

  /** Antes de tomar la forma: los días primero, como al corregirlos. */
  async tomarDias({ formaDeLaborId, desde }: FormaYFecha): Promise<void> {
    const { pendientes } = this.dependencias;
    const visibles = await pendientes.visibles(formaDeLaborId, desde);
    await pendientes.tomarDias(visibles.map(({ diaId }) => diaId));
  }

  /**
   * Copia el precio que ya rige a los renglones que lo esperaban y crea sus novedades (§8.4). El de quien todavía no tiene
   * cantidad queda con su precio y sin novedad. Con muchos, las escrituras van por partes en la misma transacción.
   */
  async completar(operador: Operador, forma: FormaYFecha): Promise<Completado> {
    const { pendientes } = this.dependencias;
    const visibles = await pendientes.visibles(forma.formaDeLaborId, forma.desde);
    await this.tomarDias(forma);
    const sinVer = (await pendientes.contar(forma.formaDeLaborId, forma.desde)) - visibles.length;
    const enPlanillaCerrada = await this.tomarPlanillasYPersonas(visibles);
    const lotes = await this.lotes(operador, { forma, visibles });
    for (const parte of partes(lotes.flatMap((l) => l.novedades))) {
      await this.dependencias.novedades.agregarVarias(parte);
    }
    const renglones = lotes.flatMap((l) => l.renglones);
    for (const parte of partes(renglones)) await pendientes.completar(parte);
    await this.dependencias.estimados.ejecutar(operador, [...new Set(visibles.map((v) => v.asistenciaId))]);
    return { renglones: renglones.length, sinVer, enPlanillaCerrada: renglones.length > 0 && enPlanillaCerrada };
  }

  /** Las planillas de cada fecha antes que las personas, como al anotar. */
  private async tomarPlanillasYPersonas(visibles: atencion.PendienteDePrecio[]): Promise<boolean> {
    const { consultas, jornadas, novedades } = this.dependencias;
    let cerrada = false;
    for (const [fecha, ids] of porFecha(visibles)) {
      const condiciones = await consultas.condiciones(ids, fecha);
      const grupos = [...new Set([...condiciones.values()].map(({ grupoDePagoId }) => grupoDePagoId))];
      const planillas = await jornadas.planillasDeLaFecha(grupos, fecha);
      cerrada ||= planillas.some(({ estado }) => estado === 'aprobada' || estado === 'pagada');
    }
    await novedades.bloquearPersonas([...new Set(visibles.map(({ trabajadorId }) => trabajadorId))]);
    return cerrada;
  }

  private async lotes(
    operador: Operador,
    { forma, visibles }: { forma: FormaYFecha; visibles: atencion.PendienteDePrecio[] },
  ): Promise<Lote[]> {
    if (visibles.length === 0) return [];
    const { pendientes, consultas, precios } = this.dependencias;
    const { formaDeLaborId } = forma;
    const asistencias = await pendientes.asistencias([...new Set(visibles.map((v) => v.asistenciaId))]);
    const vigentes = await precios.vigentes([formaDeLaborId]);
    const conceptos = await consultas.conceptosDelDia();
    const condiciones = new Map<string, Map<string, CondicionDelDia>>();
    for (const [fecha, ids] of porFecha(visibles)) condiciones.set(fecha, await consultas.condiciones(ids, fecha));
    return asistencias.flatMap((asistencia) => {
      const { fecha, localidadId, trabajadorId } = asistencia;
      const condicion = condiciones.get(fecha)?.get(trabajadorId);
      const precio = precioQueRige(vigentes, { formaDeLaborId, localidadId, fecha });
      if (!condicion || !precio) return [];
      const para = { asistencia, condicion, precio, conceptos, empresaId: operador.empresaId };
      return [completarUna(para, formaDeLaborId)];
    });
  }
}

/** Las personas de cada fecha. */
function porFecha(visibles: atencion.PendienteDePrecio[]): Map<string, string[]> {
  const fechas = new Map<string, Set<string>>();
  for (const { fecha, trabajadorId } of visibles) {
    fechas.set(fecha, (fechas.get(fecha) ?? new Set()).add(trabajadorId));
  }
  return new Map([...fechas].map(([fecha, ids]) => [fecha, [...ids]]));
}
