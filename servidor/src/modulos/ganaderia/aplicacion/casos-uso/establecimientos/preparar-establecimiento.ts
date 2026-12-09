import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeEstablecimiento } from '../../../dominio/establecimiento.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import type { EstablecimientoDto, SolicitudDeEstablecimiento } from '../../dto/establecimiento.dto.js';
import type { DependenciasDeEstablecimientos } from './dependencias-de-establecimientos.js';

type Necesarias = Pick<DependenciasDeEstablecimientos, 'localidades' | 'terceros' | 'reloj' | 'configuracion'>;

/**
 * Revisa lo que llega del cliente contra lo que el operador puede ver y arma los datos del dominio: la localidad y el
 * tercero se leen por su repositorio (existan o no en otra finca o cuenta, el error es el mismo), el nombre del
 * titular sale del tercero leído y nunca del cuerpo, y las fechas no son futuras. Corre dentro de la unidad de trabajo.
 */
export class PrepararEstablecimiento {
  constructor(private readonly dependencias: Necesarias) {}

  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeEstablecimiento,
    anterior?: EstablecimientoDto,
  ): Promise<DatosDeEstablecimiento> {
    const { localidades, terceros, reloj, configuracion } = this.dependencias;
    exigirFechaNoFutura(solicitud.fechaDeInscripcion, await reloj.hoy(operador), 'Fecha de inscripción');
    if (solicitud.localidadId !== anterior?.localidadId) await localidades.exigir(solicitud.localidadId);
    const habilitadas = await configuracion.especiesHabilitadas(operador);
    for (const especie of nuevasEspecies(solicitud, anterior)) exigirEspecieUsable(especie, habilitadas);
    const titular = solicitud.titularId ? await terceros.nombreDe(solicitud.titularId) : solicitud.titular;
    return { ...solicitud, titular };
  }
}

/** Solo se exige la especie habilitada a las que se agregan: una que ya estaba no impide editar el resto. */
function nuevasEspecies(solicitud: SolicitudDeEstablecimiento, anterior?: EstablecimientoDto) {
  return solicitud.especies.filter((especie) => !anterior?.especies.includes(especie));
}
