import {
  AsuetoDeEmpresaUsado,
  type AsuetoDeEmpresa,
  type DatosDeAsuetoDeEmpresa,
} from '../../../dominio/asueto-de-empresa.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import { datosDeAsuetoDeEmpresa } from '../../datos-de-asueto-de-empresa.js';
import type { AsuetoDeEmpresaActualizadoDto, SolicitudDeAsuetoDeEmpresa } from '../../dto/asueto-de-empresa.dto.js';
import { avisosAlInactivar } from './avisos-de-asueto-de-empresa.js';
import {
  exigirLocalidadActiva,
  asuetoDeEmpresaExistente,
  type DependenciasDeAsuetosDeEmpresa,
} from './dependencias-de-asuetos-de-empresa.js';

interface CambioDeAsuetoDeEmpresa {
  asuetoDeEmpresaId: string;
  solicitud: SolicitudDeAsuetoDeEmpresa;
}

export class ActualizarAsuetoDeEmpresa {
  constructor(private readonly dependencias: DependenciasDeAsuetosDeEmpresa) {}

  /**
   * Cambia lo escrito; inactivar o reactivar (`activo`) queda en la auditoría (cambia lo que se paga). Al inactivar un
   * asueto anual con más de un año devuelve el aviso de que puede ser condición adquirida (Código de Trabajo, art. 20).
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad (ni la nueva, si la cambia).
   * @throws LocalidadInactiva si se pasa a una localidad inactiva.
   */
  ejecutar(
    operador: Operador,
    { asuetoDeEmpresaId, solicitud }: CambioDeAsuetoDeEmpresa,
  ): Promise<AsuetoDeEmpresaActualizadoDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const asuetoDeEmpresa = await asuetoDeEmpresaExistente(repositorio, asuetoDeEmpresaId);
      const anterior = await consultas.obtener(asuetoDeEmpresaId);
      if (anterior.localidadId !== solicitud.localidadId) {
        await exigirLocalidadActiva(consultas, solicitud.localidadId);
      }
      await this.cambiar(operador, asuetoDeEmpresa, datosDeAsuetoDeEmpresa(solicitud));
      await repositorio.guardar(asuetoDeEmpresa);
      const despues = await consultas.obtener(asuetoDeEmpresaId);
      await auditarEdicion(this.dependencias.auditoria, {
        recurso: 'planilla.asuetos-de-empresa',
        antes: anterior,
        despues,
      });
      return { ...despues, avisos: await avisosAlInactivar(consultas, { anterior, despues }) };
    });
  }

  /** Lo ya usado no cambia de fecha, lugar ni medio día; inactivarlo lo apaga de hoy en adelante. */
  private async cambiar(operador: Operador, asueto: AsuetoDeEmpresa, datos: DatosDeAsuetoDeEmpresa): Promise<void> {
    const usado = await this.dependencias.consultas.usadoEnPlanilla(asueto.id.valor);
    if (usado && asueto.cambiaCuandoODonde(datos)) throw new AsuetoDeEmpresaUsado();
    const { activo, inactivoDesde } = asueto.instantanea();
    asueto.cambiarDatos(datos);
    if (datos.activo) asueto.dejarDeValerDesde(null);
    else if (activo) asueto.dejarDeValerDesde(usado ? await this.desdeCuandoSeApaga(operador, asueto) : null);
    else asueto.dejarDeValerDesde(inactivoDesde);
  }

  /** Hoy, salvo que una planilla aprobada ya pague un día que todavía no llega: entonces, desde el día siguiente. */
  private async desdeCuandoSeApaga(operador: Operador, asueto: AsuetoDeEmpresa): Promise<string> {
    const { consultas, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const pagado = await consultas.ultimoDiaPagado(asueto.id.valor);
    return pagado !== null && pagado >= hoy ? sumarDias(pagado, 1) : hoy;
  }
}
