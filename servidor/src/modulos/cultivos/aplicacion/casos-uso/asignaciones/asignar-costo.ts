import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Asignacion } from '../../../dominio/asignacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { AsignacionDto, SolicitudDeAsignacion, VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import {
  datosDeEventoDeAsignacion,
  publicarAsignacion,
  type DependenciasDeAsignaciones,
} from './dependencias-de-asignaciones.js';
import { PreparadorDeAsignacion } from './preparar-asignacion.js';

/** Clave del correlativo de las asignaciones por empresa y año. */
const CLAVE_DE_CORRELATIVO = 'cultivos.asignaciones';

export class AsignarCosto {
  private readonly preparador: PreparadorDeAsignacion;

  constructor(private readonly dependencias: DependenciasDeAsignaciones) {
    this.preparador = new PreparadorDeAsignacion(dependencias);
  }

  /**
   * Carga parte de una línea de compra o de un movimiento de Bancos a un ciclo o a la bolsa común de una localidad.
   * Lleva la fecha del origen (movida al primer período abierto si el suyo cerró), agrega la fila del auxiliar si hay
   * ciclo, pone el ciclo en curso si estaba planificado y anuncia el costo asignado. Devuelve los avisos de §3.4.
   * @throws SinPermisoDeCostos, SinPermisoDelOrigen, RequiereLibroDeCompras o RequiereBancos si falta acceso.
   * @throws RecursoNoEncontrado si el ciclo, la localidad, el rubro o el origen no existen o el operador no los ve.
   * @throws LaborDeCicloCerrado si el ciclo está cerrado o anulado.
   * @throws LineaNoAsignable, ConceptoNoAsignable, MovimientoDeJornalesNoAsignable, AsignacionDeOtraLocalidad o
   *   AsignacionMayorQueLaLinea si no se puede asignar eso.
   */
  ejecutar(
    operador: Operador,
    entrada: { solicitud: SolicitudDeAsignacion; vista: VistaDeAsignaciones },
  ): Promise<AsignacionDto> {
    const { unidadDeTrabajo, correlativos, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { datos, ciclo, avisos } = await this.preparador.preparar(operador, entrada);
      const numero = await correlativos.siguiente(CLAVE_DE_CORRELATIVO, datos.fecha);
      const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
      const asignacion = Asignacion.registrar({ empresaId, ...numero }, datos);
      await this.guardar(operador, { ciclo, asignacion });
      return { ...(await consultas.obtener(asignacion.id.valor)), avisos };
    });
  }

  /** Guarda la asignación, su fila del auxiliar (solo con ciclo), el ciclo en curso y el evento. */
  private async guardar(operador: Operador, { ciclo, asignacion }: { ciclo: Ciclo | null; asignacion: Asignacion }) {
    const { repositorio, auxiliar, ciclos } = this.dependencias;
    await repositorio.agregar(asignacion);
    if (ciclo) {
      const { id, empresaId, fecha, cicloId, localidadId, rubroId, montoCentavos } = asignacion.instantanea();
      await auxiliar.agregar({
        empresaId: empresaId.valor,
        cicloId: cicloId as string,
        localidadId,
        fecha,
        rubroId,
        parcelaId: null,
        origen: 'asignacion',
        origenId: id.valor,
        montoCentavos,
        esReversa: false,
      });
      if (ciclo.ponerEnCurso()) await ciclos.guardar(ciclo);
    }
    const datos = datosDeEventoDeAsignacion({ empresaId: operador.empresaId, ciclo, asignacion });
    await publicarAsignacion(this.dependencias, datos);
  }
}
