import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Conteo } from '../../../dominio/conteo.js';
import { JornadaCerrada } from '../../../dominio/jornada.js';
import { ConteoInvalido } from '../../../dominio/errores-de-conteos.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { FichaDeConteoDto, SolicitudDeConteo } from '../../dto/conteo.dto.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

export class AbrirConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /**
   * Abre el conteo de una finca en una fecha (con la jornada de la Manga, si se cuenta en una). Sin `alcance`, toma el
   * de la configuración de la empresa.
   * @throws FechaFutura si la fecha es posterior a hoy.
   * @throws RecursoNoEncontrado si la finca o la jornada no existen o el operador no las ve.
   * @throws JornadaCerrada si la jornada está cerrada.
   * @throws ConteoInvalido si la jornada es de otra finca o de otra actividad, o si el responsable no sirve.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeConteo): Promise<FichaDeConteoDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, localidades, configuracion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del conteo');
      await localidades.exigir(solicitud.localidadId);
      if (solicitud.jornadaId !== null) await this.exigirJornada(solicitud);
      const alcance = solicitud.alcance ?? (await configuracion.alcancePredeterminadoDeConteo(operador));
      const conteo = Conteo.abrir(Identificador.desde(operador.empresaId), { ...solicitud, alcance });
      await repositorio.agregar(conteo);
      return consultas.obtener(conteo.id.valor);
    });
  }

  private async exigirJornada({ jornadaId, localidadId }: SolicitudDeConteo): Promise<void> {
    const jornada = await this.dependencias.jornadas.buscar(Identificador.desde(jornadaId ?? ''));
    if (!jornada) throw new RecursoNoEncontrado('La jornada');
    const { localidadId: deLaJornada, actividad, cerrada } = jornada.instantanea();
    if (cerrada) throw new JornadaCerrada('La jornada está cerrada: no admite más conteos.');
    if (deLaJornada !== localidadId) throw new ConteoInvalido('La jornada es de otra finca que el conteo.');
    if (actividad !== 'conteo' && actividad !== 'mixta')
      throw new ConteoInvalido('La jornada no es de conteo: ábrala con la actividad «conteo» o «mixta».');
  }
}
