import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import { buscarBloqueando } from '../ajustes/aprobar-ajuste.js';
import type { DependenciasDeAjustes } from '../ajustes/dependencias-de-ajustes.js';
import { AnularAjuste, RechazarAjuste } from '../ajustes/rechazar-y-anular-ajuste.js';

type Orden = OrdenesEntreModulos['inventarios.anular_perdida_de_produccion'];

/** La respuesta no lleva el ajuste: no hace falta recortarle nada. */
const VISTA: VistaDelKardex = { verCostos: false, veTodasLasBodegas: false };

/**
 * La orden `inventarios.anular_perdida_de_produccion`: deshace la pérdida de un lote que se anula, sin saltarse a la
 * segunda persona que la aprobó.
 */
export class AnularPerdidaDeProduccion {
  private readonly rechazo: RechazarAjuste;
  private readonly anulacion: AnularAjuste;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.rechazo = new RechazarAjuste(dependencias);
    this.anulacion = new AnularAjuste(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si no es una pérdida de producción o no se ve su bodega.
   * @throws AccesoDenegado si está aprobada y quien ordena no anula ajustes.
   * @throws AnularLoPropio, MesCerrado, DocumentoConCorrecciones.
   */
  ejecutar(operador: Operador, { ajusteId, motivo, puedeAnular }: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { origen, estado } = await buscarBloqueando(this.dependencias, ajusteId);
      if (origen !== 'produccion') throw new RecursoNoEncontrado('La pérdida');
      if (estado === 'rechazado' || estado === 'anulado') return { estado, avisos: [] };
      const pedido = { ajusteId, motivo };
      if (estado === 'por_aprobar') {
        await this.rechazo.ejecutar(operador, pedido, VISTA);
        return { estado: 'rechazado' as const, avisos: [] };
      }
      if (!puedeAnular) {
        throw new AccesoDenegado('La pérdida ya está aprobada: anularla exige el permiso de anular ajustes.');
      }
      const { avisos } = await this.anulacion.ejecutar(operador, pedido, VISTA);
      return { estado: 'anulado' as const, avisos };
    });
  }
}
