import { anioDe } from '../../../../core/calendario/dominio/fecha-iso.js';
import { asuetosDelDiaDeLaPersona } from '../../../dominio/asuetos-por-fiesta-local.js';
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

/** Para quién la fecha es asueto o descanso (§6.7): el calendario de ley, el de su localidad, el de la empresa y su semana. */
export async function descansosDelDia(
  dependencias: DependenciasDeDescansos,
  condiciones: Map<string, CondicionDelDia>,
  fecha: string,
): Promise<Map<string, DescansoDelDia>> {
  const { calendario, fiestas, consultas } = dependencias;
  const localidades = [...new Set([...condiciones.values()].map(({ localidadId }) => localidadId))];
  const deLey = await calendario.asuetosDelAnio(anioDe(fecha));
  const locales = await fiestas.activasDe(localidades);
  const propios = await consultas.asuetosDeLaEmpresa(localidades);
  const dias = await diasDeLaSemana(dependencias, condiciones, fecha);
  const periodo = { desde: fecha, hasta: fecha };
  return new Map(
    [...condiciones].map(([id, { localidadId, fechaAncla, esMadre }]) => {
      const asuetos = asuetosDelDiaDeLaPersona(deLey, {
        fiestas: locales.filter((f) => f.localidadId === localidadId),
        deLaEmpresa: propios.filter((a) => a.localidadId === null || a.localidadId === localidadId),
        periodo,
        esMadre,
      });
      return [id, descansoDelDia({ fecha, fechaAncla, asuetos, diasTrabajados: dias.get(id) ?? 0 })];
    }),
  );
}
