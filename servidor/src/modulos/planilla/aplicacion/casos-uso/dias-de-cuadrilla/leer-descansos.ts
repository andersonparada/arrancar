import { anioDe } from '../../../../core/calendario/dominio/fecha-iso.js';
import { asuetosDeLaPersona } from '../../../dominio/asuetos-por-fiesta-local.js';
import type { AsuetoDePlanilla } from '../../../dominio/asuetos-de-planilla.js';
import { inicioDeLaSemana } from '../../../dominio/calculo/calendario-de-calculo.js';
import { descansoDelDia, type DescansoDelDia } from '../../../dominio/dias-de-cuadrilla/descanso-o-asueto.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import type { CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';

export type DependenciasDeDescansos = Pick<DependenciasDeDias, 'calendario' | 'fiestas' | 'consultas'>;

/** Los días que cada quien ya lleva en su semana: se pregunta una vez por cada día en que empiezan las semanas. */
async function diasDeLaSemana(
  { consultas }: DependenciasDeDescansos,
  condiciones: Map<string, CondicionDelDia>,
  fecha: string,
): Promise<Map<string, number>> {
  const porInicio = new Map<string, string[]>();
  for (const [id, { fechaAncla }] of condiciones) {
    const inicio = inicioDeLaSemana(fecha, fechaAncla);
    porInicio.set(inicio, [...(porInicio.get(inicio) ?? []), id]);
  }
  const dias = new Map<string, number>();
  for (const [inicio, ids] of porInicio) {
    if (inicio === fecha) continue;
    for (const [id, cuantos] of await consultas.diasTrabajados(ids, inicio, sumarDias(fecha, -1)))
      dias.set(id, cuantos);
  }
  return dias;
}

/** El que no es de todos (el de las madres) no se nombra: lo lee quien solo anota la asistencia. */
function nombreDelAsueto(asuetos: readonly AsuetoDePlanilla[], fecha: string): string | null {
  return asuetos.find((asueto) => asueto.fecha === fecha && asueto.aplicaA === 'todos')?.nombre ?? null;
}

/** Si la fecha es descanso o asueto de una persona y, si es asueto, cómo se llama. */
export interface DescansoConAsueto {
  descanso: DescansoDelDia;
  asueto: string | null;
  /** La fecha es asueto suyo, también el que no se nombra: en él no vale «descansó otro día». */
  esAsueto: boolean;
}

/** Para quién la fecha es asueto o descanso (§6.7): el calendario de ley, el de su localidad, el de la empresa y su semana. */
export async function descansosDelDia(
  dependencias: DependenciasDeDescansos,
  condiciones: Map<string, CondicionDelDia>,
  fecha: string,
): Promise<Map<string, DescansoDelDia>> {
  const detalle = await descansosConAsueto(dependencias, condiciones, fecha);
  return new Map([...detalle].map(([id, { descanso }]) => [id, descanso]));
}

/** Lo mismo que `descansosDelDia`, con el nombre del asueto para decirlo antes de marcar quién vino. */
export async function descansosConAsueto(
  dependencias: DependenciasDeDescansos,
  condiciones: Map<string, CondicionDelDia>,
  fecha: string,
): Promise<Map<string, DescansoConAsueto>> {
  const { calendario, fiestas, consultas } = dependencias;
  const localidades = [...new Set([...condiciones.values()].map(({ localidadId }) => localidadId))];
  const [deLey, periodo] = [await calendario.asuetosDelAnio(anioDe(fecha)), { desde: fecha, hasta: fecha }];
  const [locales, propios] = [await fiestas.activasDe(localidades), await consultas.asuetosDeLaEmpresa(localidades)];
  const dias = await diasDeLaSemana(dependencias, condiciones, fecha);
  return new Map(
    [...condiciones].map(([id, { localidadId, fechaAncla, esMadre }]) => {
      const asuetos = asuetosDeLaPersona(deLey, {
        localidadId,
        fiestas: locales,
        deLaEmpresa: propios,
        periodo,
        esMadre,
      });
      const descanso = descansoDelDia({ fecha, fechaAncla, asuetos, diasTrabajados: dias.get(id) ?? 0 });
      const esAsueto = asuetos.some((asueto) => asueto.fecha === fecha);
      return [id, { descanso, asueto: nombreDelAsueto(asuetos, fecha), esAsueto }];
    }),
  );
}

/** Un día de asueto de todos en un lugar, para señalarlo en la hoja en blanco. */
export interface AsuetoDelLugar {
  fecha: string;
  nombre: string;
  medioDia: boolean;
}

/** Los asuetos de todos en esa localidad (o los generales, sin localidad) dentro del período, uno por fecha. */
export async function asuetosDelLugar(
  { calendario, fiestas, consultas }: DependenciasDeDescansos,
  localidadId: string | null,
  periodo: { desde: string; hasta: string },
): Promise<AsuetoDelLugar[]> {
  const anios = [...new Set([anioDe(periodo.desde), anioDe(periodo.hasta)])];
  const deLey: AsuetoDePlanilla[] = [];
  for (const anio of anios) deLey.push(...(await calendario.asuetosDelAnio(anio)));
  const suyas = localidadId === null ? [] : [localidadId];
  const propios = await consultas.asuetosDeLaEmpresa(suyas);
  const asuetos = asuetosDeLaPersona(deLey, {
    localidadId,
    fiestas: await fiestas.activasDe(suyas),
    deLaEmpresa: propios,
    periodo,
    esMadre: false,
  });
  return asuetos.map(({ fecha, nombre, medioDia }) => ({ fecha, nombre, medioDia }));
}
