import { anioDe } from '../../core/calendario/dominio/fecha-iso.js';
import type { AsuetoDePlanilla } from '../dominio/asuetos-de-planilla.js';
import { asuetosDelDiaDeLaPersona } from '../dominio/asuetos-por-fiesta-local.js';
import type { Periodo } from '../dominio/periodos-de-planilla.js';
import type { DependenciasDeDescansos } from './casos-uso/dias-de-cuadrilla/leer-descansos.js';
import type { CalendarioDelGoce, CalendarioDeLaPersona } from './puertos/puertos-de-vacaciones.js';

/** Los mismos asuetos de El día de la cuadrilla (de ley, de la localidad y de la empresa), de todo un período. */
export class CalendarioDelGoceDeLaPersona implements CalendarioDelGoce {
  constructor(private readonly dependencias: DependenciasDeDescansos) {}

  async de(trabajadorId: string, periodo: Periodo): Promise<CalendarioDeLaPersona | null> {
    const condicion = (await this.dependencias.consultas.condiciones([trabajadorId], periodo.desde)).get(trabajadorId);
    if (!condicion) return null;
    const { localidadId, fechaAncla, esMadre } = condicion;
    const asuetos = asuetosDelDiaDeLaPersona(await this.deLey(periodo), {
      fiestas: await this.dependencias.fiestas.activasDe([localidadId]),
      deLaEmpresa: (await this.dependencias.consultas.asuetosDeLaEmpresa([localidadId])).filter(
        (asueto) => asueto.localidadId === null || asueto.localidadId === localidadId,
      ),
      periodo,
      esMadre,
    });
    return { localidadId, fechaAncla, asuetos: asuetos.map(({ fecha, medioDia }) => ({ fecha, medioDia })) };
  }

  private async deLey({ desde, hasta }: Periodo): Promise<AsuetoDePlanilla[]> {
    const asuetos: AsuetoDePlanilla[] = [];
    for (const anio of new Set([anioDe(desde), anioDe(hasta)])) {
      asuetos.push(...(await this.dependencias.calendario.asuetosDelAnio(anio)));
    }
    return asuetos;
  }
}
