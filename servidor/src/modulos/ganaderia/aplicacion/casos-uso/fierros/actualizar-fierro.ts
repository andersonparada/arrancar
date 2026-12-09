import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { datosDeFierro } from '../../datos-de-fierro.js';
import type { FierroDto, SolicitudDeFierro } from '../../dto/fierro.dto.js';
import { fierroExistente, type DependenciasDeFierros } from './dependencias-de-fierros.js';

interface CambioDeFierro {
  fierroId: string;
  solicitud: SolicitudDeFierro;
}

export class ActualizarFierro {
  constructor(private readonly dependencias: DependenciasDeFierros) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws FechaFutura si la fecha de registro es posterior a hoy.
   */
  ejecutar(operador: Operador, { fierroId, solicitud }: CambioDeFierro): Promise<FierroDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fierro = await fierroExistente(repositorio, fierroId);
      const anterior = await consultas.obtener(fierroId);
      exigirFechaNoFutura(solicitud.fechaDeRegistro, await reloj.hoy(operador), 'Fecha de registro');
      fierro.cambiarDatos(datosDeFierro(solicitud));
      await repositorio.guardar(fierro);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'ganaderia.fierros',
        registroId: fierroId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: solicitud.activo,
      });
      return consultas.obtener(fierroId);
    });
  }
}
