import { feriadosCalculados } from '../../core/calendario/dominio/feriados-calculados.js';
import { anioDe } from '../../core/calendario/dominio/fecha-iso.js';
import { combinarAsuetos, type AsuetoDePlanilla } from '../dominio/asuetos-de-planilla.js';
import type { AsuetoLaboral } from '../dominio/cifras.js';
import type { RepositorioDeVigencias } from './puertos/repositorio-de-vigencias.js';

/**
 * El calendario de asuetos que paga la planilla (CT art. 127). Parte de lo que calcula el core (`feriadosCalculados`:
 * fijos, Jueves, Viernes y Sábado Santo y los medios días del 24 y 31 de diciembre) y le aplica lo que una ley agregó o
 * quitó (`planilla.asuetos_laborales`). No usa `core.feriados`: esos son asuetos de la SAT para plazos tributarios y no
 * obligan al patrono. La fiesta local de cada localidad se suma aparte (PL-1).
 */
export class CalendarioLaboralDePlanilla {
  constructor(private readonly asuetos: Pick<RepositorioDeVigencias<AsuetoLaboral>, 'listar'>) {}

  /** Los asuetos de un año, por fecha. @throws FechaInvalida si el año no es válido. */
  async asuetosDelAnio(anio: number): Promise<AsuetoDePlanilla[]> {
    return combinarAsuetos(anio, feriadosCalculados(anio), await this.asuetos.listar());
  }

  /** El asueto de esa fecha, o `null` si es un día común. @throws FechaInvalida */
  async asuetoDe(fecha: string): Promise<AsuetoDePlanilla | null> {
    const delAnio = await this.asuetosDelAnio(anioDe(fecha));
    return delAnio.find((asueto) => asueto.fecha === fecha) ?? null;
  }
}
