import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeSalidaPorVenta } from '../../../dominio/salida-por-venta.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { ResolutorDeRenglones } from '../../kardex/resolutor-de-renglones.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { respuestaDeOrden } from './respuesta-de-orden.js';

type Orden = OrdenesEntreModulos['inventarios.registrar_salida_por_venta'];

interface Resultado {
  respuesta: Orden['respuesta'];
  eventos: EventoDominio[];
}

/** La orden `inventarios.registrar_salida_por_venta`: saca de la bodega de la caja lo vendido, al costo del método. */
export class RegistrarSalidaPorVenta {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * Registra una salida `salida_por_venta` ligada a su origen y responde su costo y el de cada renglón. **Idempotente**:
   * si el origen ya tiene una salida vigente, la devuelve sin tocar el kardex (los candados de los artículos se toman
   * antes de buscarla, así dos órdenes iguales a la vez no crean dos). Publica `costo_recalculado` si una venta con
   * fecha anterior cambió el costo de salidas posteriores.
   * @throws RecursoNoEncontrado si algo de lo pedido no existe o no se ve.
   * @throws ExistenciaNegativa, MesCerrado, FechaAnteriorAlInicio, LoteObligatorio, UnidadSinConversion, DocumentoInvalido.
   */
  async ejecutar(operador: Operador, orden: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    const { respuesta, eventos } = await unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, orden));
    await publicadorEventos.publicar(eventos);
    return respuesta;
  }

  private async registrar(operador: Operador, orden: Orden['datos']): Promise<Resultado> {
    const { almacen, documentos } = this.dependencias;
    await almacen.bloquear(orden.renglones.map((renglon) => renglon.articuloId));
    const existente = await documentos.buscarPorOrigen({ clase: 'salida_por_venta', ...orden.origen });
    if (existente) {
      const movimientos = await almacen.movimientosDelDocumento(existente.id);
      return { respuesta: respuestaDeOrden(existente, movimientos), eventos: [] };
    }
    return this.registrarNueva(operador, orden);
  }

  private async registrarNueva(operador: Operador, orden: Orden['datos']): Promise<Resultado> {
    const resueltos = await this.resolutor.resolver(
      orden.renglones.map((renglon) => ({
        articuloId: renglon.articuloId,
        loteId: renglon.loteId ?? null,
        cantidad: renglon.cantidad,
        unidadId: renglon.unidadId ?? null,
        costoTotal: null,
      })),
    );
    const plan = planDeSalidaPorVenta({
      fecha: orden.fecha,
      bodegaId: orden.bodegaId,
      origen: orden.origen,
      observaciones: orden.observaciones ?? null,
      renglones: resueltos.renglones,
    });
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    return {
      respuesta: respuestaDeOrden(registro.documento, registro.movimientos),
      eventos: registro.eventosDeRecalculo,
    };
  }
}
