import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AsistenteSinTareas,
  AsistenteYaRegistrado,
  UnidadSinTarifa,
} from '../../../dominio/cuadrillas/errores-de-jornada.js';
import type { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import { formaDePagoDelAsistente, pagaElDia, pagaLaTarea } from '../../../dominio/cuadrillas/pago-del-asistente.js';
import { Novedad } from '../../../dominio/novedad.js';
import type {
  AsistenteGuardado,
  CondicionDelReparto,
  RegistradoDeLaPersona,
} from '../../puertos/puertos-de-reparto.js';
import type { PersonaConFicha } from './altas-del-reparto.js';

export interface ContextoDelPlan {
  jornada: JornadaDeCuadrilla;
  condiciones: Map<string, CondicionDelReparto>;
  registrado: Map<string, RegistradoDeLaPersona>;
  /** Cómo se le pagó en el reparto que se reemplaza, a quien tenía unidades. */
  elegidas: Map<string, 'dia' | 'tarea' | 'dia_y_tarea'>;
  mixtoPorOmision: 'tarea' | 'dia_y_tarea';
  /** El valor del concepto de unidades; con él hay tarifa aunque la condición no la traiga. */
  valorDelConcepto: string | null;
  conceptoJornal: string;
}

export interface PlanDelReparto {
  asistentes: AsistenteGuardado[];
  novedades: Novedad[];
}

type Problema = 'sinTareas' | 'yaRegistrados' | 'sinTarifa';

/** El concepto de los días: el único de salario ordinario por día que tenga su condición, o el jornal de sistema. */
function conceptoDeLosDias({ conceptos }: CondicionDelReparto, jornal: string): string {
  const porDia = conceptos.filter((c) => c.formaDeCalculo === 'por_dia' && c.naturaleza === 'salario_ordinario');
  return porDia.length === 1 ? porDia[0]!.conceptoId : jornal;
}

function asistenteDe(persona: PersonaConFicha, contexto: ContextoDelPlan): AsistenteGuardado | null {
  const jornada = contexto.jornada.instantanea();
  const condicion = contexto.condiciones.get(persona.trabajadorId)!;
  const sePagaPor = formaDePagoDelAsistente({
    tipoDePago: condicion.tipoDePago,
    conUnidades: persona.unidades !== null,
    cobraElConcepto: condicion.conceptos.some(({ conceptoId }) => conceptoId === jornada.conceptoDeUnidadesId),
    elegida: persona.sePagaPor ?? contexto.elegidas.get(persona.trabajadorId) ?? null,
    mixtoPorOmision: contexto.mixtoPorOmision,
  });
  if (sePagaPor === null) return null;
  return {
    id: Identificador.nuevo<'AsistenteDeJornada'>().valor,
    empresaId: jornada.empresaId.valor,
    jornadaId: jornada.id.valor,
    localidadId: jornada.localidadId,
    grupoDePagoId: jornada.grupoDePagoId!,
    trabajadorId: persona.trabajadorId,
    jornales: deCentavos(aCentavos(persona.jornales)),
    unidades: persona.unidades,
    sePagaPor,
    altaEnElReparto: persona.altaEnElReparto,
  };
}

function problemasDe(asistente: AsistenteGuardado, contexto: ContextoDelPlan): Problema[] {
  const condicion = contexto.condiciones.get(asistente.trabajadorId)!;
  const ocupado = contexto.registrado.get(asistente.trabajadorId)?.dias ?? 0;
  const { conceptoDeUnidadesId } = contexto.jornada.instantanea();
  const tarifa =
    condicion.conceptos.find(({ conceptoId }) => conceptoId === conceptoDeUnidadesId)?.valor ??
    contexto.valorDelConcepto;
  return [
    ...(ocupado + aCentavos(asistente.jornales) > 100 ? (['yaRegistrados'] as const) : []),
    ...(pagaLaTarea(asistente.sePagaPor) && tarifa === null ? (['sinTarifa'] as const) : []),
  ];
}

/** Las novedades que le tocan: sus días, sus unidades, las dos o ninguna (quien tiene sueldo). */
function novedadesDe(asistente: AsistenteGuardado, contexto: ContextoDelPlan): Novedad[] {
  const { fecha, conceptoDeUnidadesId, empresaId } = contexto.jornada.instantanea();
  const condicion = contexto.condiciones.get(asistente.trabajadorId)!;
  const comun = {
    trabajadorId: asistente.trabajadorId,
    fecha,
    localidadId: condicion.localidadId,
    grupoDePagoId: condicion.grupoDePagoId,
    jornadaId: asistente.jornadaId,
    asistenteId: asistente.id,
  };
  const dias = pagaElDia(asistente.sePagaPor)
    ? [
        {
          clase: 'dias' as const,
          conceptoId: conceptoDeLosDias(condicion, contexto.conceptoJornal),
          cantidad: asistente.jornales,
        },
      ]
    : [];
  const unidades = pagaLaTarea(asistente.sePagaPor)
    ? [{ clase: 'unidades' as const, conceptoId: conceptoDeUnidadesId!, cantidad: asistente.unidades! }]
    : [];
  return [...dias, ...unidades].map((datos) => Novedad.deUnaCuadrilla(empresaId, { ...comun, ...datos }));
}

function exigirSinProblemas(problemas: Record<Problema, string[]>, nombres: Map<string, string>): void {
  const de = (ids: string[]) => ids.map((id) => nombres.get(id) ?? 'una persona que usted no ve');
  if (problemas.sinTareas.length > 0) throw new AsistenteSinTareas(de(problemas.sinTareas));
  if (problemas.yaRegistrados.length > 0) throw new AsistenteYaRegistrado(de(problemas.yaRegistrados));
  if (problemas.sinTarifa.length > 0) throw new UnidadSinTarifa(de(problemas.sinTarifa));
}

/**
 * Qué fila y qué novedades le tocan a cada persona (§39.11).
 * @throws AsistenteSinTareas, AsistenteYaRegistrado o UnidadSinTarifa, con los nombres.
 */
export function armarPlan(
  personas: PersonaConFicha[],
  contexto: ContextoDelPlan,
  nombres: Map<string, string>,
): PlanDelReparto {
  const problemas: Record<Problema, string[]> = { sinTareas: [], yaRegistrados: [], sinTarifa: [] };
  const asistentes: AsistenteGuardado[] = [];
  for (const persona of personas) {
    const asistente = asistenteDe(persona, contexto);
    if (!asistente) {
      problemas.sinTareas.push(persona.trabajadorId);
      continue;
    }
    for (const problema of problemasDe(asistente, contexto)) problemas[problema].push(persona.trabajadorId);
    asistentes.push(asistente);
  }
  exigirSinProblemas(problemas, nombres);
  return { asistentes, novedades: asistentes.flatMap((asistente) => novedadesDe(asistente, contexto)) };
}
