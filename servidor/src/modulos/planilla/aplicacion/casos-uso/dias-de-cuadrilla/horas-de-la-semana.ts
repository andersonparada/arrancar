import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { inicioDeLaSemana } from '../../../dominio/calculo/calendario-de-calculo.js';
import type { PersonaDelDia } from '../../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import { horasOrdinariasDelDia } from '../../../dominio/reglas-de-novedad.js';
import type { PorAtenderDto } from '../../dto/pendientes-de-dias.dto.js';
import type { PoliticasDelDiaCorto } from '../../puertos/politicas-del-dia-corto.js';
import type { CondicionDelDia, ConsultasDeDias } from '../../puertos/puertos-de-dias.js';

interface DependenciasDeLaSemana {
  consultas: Pick<ConsultasDeDias, 'condiciones' | 'jornadasOrdinarias'>;
  delDiaCorto: Pick<PoliticasDelDiaCorto, 'extraDesdeElLimite' | 'limiteSemanal'>;
}

interface Semana {
  condiciones: Map<string, CondicionDelDia>;
  fecha: string;
  /** La fecha hasta donde se suma: la víspera al anotar, el propio día al listar lo pendiente. */
  hasta: string;
}

/** Centésimas ordinarias que cada quien lleva en su semana; una consulta por cada día en que empiezan las semanas. */
async function llevadas(
  { consultas }: DependenciasDeLaSemana,
  ids: string[],
  { condiciones, fecha, hasta }: Semana,
): Promise<Map<string, number>> {
  const porInicio = new Map<string, string[]>();
  for (const id of ids) {
    const inicio = inicioDeLaSemana(fecha, condiciones.get(id)!.fechaAncla);
    porInicio.set(inicio, [...(porInicio.get(inicio) ?? []), id]);
  }
  const lleva = new Map<string, number>();
  for (const [inicio, delGrupo] of porInicio) {
    const jornadas = inicio > hasta ? new Map() : await consultas.jornadasOrdinarias(delGrupo, inicio, hasta);
    for (const id of delGrupo) {
      const { jornada, horasSemanales } = condiciones.get(id)!;
      lleva.set(id, Math.round((jornadas.get(id) ?? 0) * horasOrdinariasDelDia(jornada, horasSemanales)));
    }
  }
  return lleva;
}

/** Con la extra desde el límite semanal, dice a cada persona del día corto cuánto le cabe todavía. */
export async function conLoQueCabeEnLaSemana(
  dependencias: DependenciasDeLaSemana,
  operador: Operador,
  { personas, condiciones, fecha }: { personas: PersonaDelDia[] } & Pick<Semana, 'condiciones' | 'fecha'>,
): Promise<PersonaDelDia[]> {
  const cortas = personas.filter((p) => p.horasCortas && p.trabajadorId);
  const { delDiaCorto } = dependencias;
  if (cortas.length === 0 || !(await delDiaCorto.extraDesdeElLimite(operador))) return personas;
  const limite = (await delDiaCorto.limiteSemanal(operador)) * 100;
  const ids = cortas.map((p) => p.trabajadorId);
  const lleva = await llevadas(dependencias, ids, { condiciones, fecha, hasta: sumarDias(fecha, -1) });
  return personas.map((p) =>
    lleva.has(p.trabajadorId) ? { ...p, libreEnLaSemana: limite - lleva.get(p.trabajadorId)! } : p,
  );
}

/** A lo que espera por ser anterior al límite le pone cuánto lleva esa semana, para decidir. */
export async function conLaSemana(
  dependencias: DependenciasDeLaSemana,
  operador: Operador,
  porAtender: PorAtenderDto[],
): Promise<PorAtenderDto[]> {
  const bajoElLimite = porAtender.filter((p) => p.causa === 'horas_antes_del_limite');
  if (bajoElLimite.length === 0) return porAtender;
  const limite = deCentavos(aCentavos(String(await dependencias.delDiaCorto.limiteSemanal(operador))));
  const porFecha = new Map<string, Map<string, number>>();
  for (const fecha of new Set(bajoElLimite.map((p) => p.fecha))) {
    const ids = [...new Set(bajoElLimite.filter((p) => p.fecha === fecha).map((p) => p.trabajadorId))];
    const condiciones = await dependencias.consultas.condiciones(ids, fecha);
    const conCondicion = ids.filter((id) => condiciones.has(id));
    porFecha.set(fecha, await llevadas(dependencias, conCondicion, { condiciones, fecha, hasta: fecha }));
  }
  return porAtender.map((p) => {
    const lleva = p.causa === 'horas_antes_del_limite' ? porFecha.get(p.fecha)?.get(p.trabajadorId) : undefined;
    return lleva === undefined ? p : { ...p, semana: { lleva: deCentavos(lleva), limite } };
  });
}
