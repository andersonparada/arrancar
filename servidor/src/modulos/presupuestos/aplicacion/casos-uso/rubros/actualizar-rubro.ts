import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RubroConRenglones, RubroInvalido, type Rubro } from '../../../dominio/rubro.js';
import { datosDeRubro } from '../../datos-de-rubro.js';
import type { RubroDto, SolicitudDeCambioDeRubro } from '../../dto/rubro.dto.js';
import { rubroBloqueado, type DependenciasDeRubros } from './dependencias-de-rubros.js';

interface CambioDeRubro {
  rubroId: string;
  solicitud: SolicitudDeCambioDeRubro;
}

/** Lo que se comparó contra lo aprobado y con lo que se calcula el dinero por mes. */
const cambiaElDinero = (antes: RubroDto, despues: SolicitudDeCambioDeRubro) =>
  antes.mueveDinero !== despues.mueveDinero ||
  antes.pagaIva !== despues.pagaIva ||
  (despues.sentido ?? antes.sentido) !== antes.sentido ||
  (despues.esDePlanilla ?? antes.esDePlanilla) !== antes.esDePlanilla;

const sinCambios = (antes: RubroDto, despues: RubroDto) =>
  (Object.keys(antes) as (keyof RubroDto)[]).every((campo) => antes[campo] === despues[campo]);

export class ActualizarRubro {
  constructor(private readonly dependencias: DependenciasDeRubros) {}

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la empresa.
   * @throws RubroConRenglones si cambia lo que mide y ya está presupuestado.
   * @throws RubroInvalido si está en un presupuesto aprobado y cambia «mueve dinero» o «paga IVA» sin motivo.
   */
  ejecutar(operador: Operador, { rubroId, solicitud }: CambioDeRubro): Promise<RubroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Con candado: nadie lo presupuesta entre la revisión y el cambio.
      const rubro = await rubroBloqueado(repositorio, rubroId);
      const anterior = await consultas.obtener(rubroId);
      await this.exigirQueSePueda(rubro, anterior, solicitud);
      rubro.cambiarDatos(datosDeRubro(solicitud));
      await repositorio.guardar(rubro);
      const nuevo = await consultas.obtener(rubroId);
      if (!sinCambios(anterior, nuevo)) await this.auditar(anterior, nuevo, solicitud.motivo);
      return nuevo;
    });
  }

  private async exigirQueSePueda(rubro: Rubro, antes: RubroDto, despues: SolicitudDeCambioDeRubro): Promise<void> {
    const { repositorio } = this.dependencias;
    // Cambiar lo que mide un rubro ya presupuestado cambiaría de sentido lo que se aprobó.
    if (despues.mide !== antes.mide && (await repositorio.tieneRenglones(rubro.id))) throw new RubroConRenglones();
    if (!despues.motivo && cambiaElDinero(antes, despues) && (await repositorio.estaEnUnAprobado(rubro.id)))
      throw new RubroInvalido('El rubro está en un presupuesto aprobado: escriba el motivo del cambio.');
  }

  /** Activar e inactivar llevan su propia acción; lo demás, «corregir». */
  private auditar(anterior: RubroDto, nuevo: RubroDto, motivo: string | null | undefined): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'presupuestos.rubros', registroId: anterior.id, anterior, motivo };
    if (anterior.activo === nuevo.activo) return auditoria.registrar({ ...entrada, accion: 'corregir' });
    return auditarCambioDeEstado(auditoria, { ...entrada, activoAntes: anterior.activo, activoDespues: nuevo.activo });
  }
}
