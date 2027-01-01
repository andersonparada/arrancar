import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { planDeCorreccionDeProduccion } from '../../../dominio/correccion-de-produccion.js';
import { esDeObra } from '../../../dominio/costeo/destino-de-movimiento.js';
import { RecalculoCambiaSalidaDeObra } from '../../../dominio/errores-de-activo-fijo.js';
import { EntradasDeOrigenInvalidas } from '../../../dominio/errores-de-venta.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import type { DependenciasDeProduccion } from './dependencias-de-produccion.js';

type Orden = OrdenesEntreModulos['inventarios.corregir_entrada_de_produccion'];
type Datos = Orden['datos'];

/**
 * La orden `inventarios.corregir_entrada_de_produccion` (D2): un documento nuevo que corrige las libras y el reparto del
 * costo de lo que entró de un lote, sin tocar la entrada. La asienta quien lo ordena. Se anula con
 * `inventarios.anular_documento_de_origen`.
 */
export class CorregirEntradaDeProduccion {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeProduccion) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  /**
   * @throws EntradasDeOrigenInvalidas si la entrada no es de ese lote, no está vigente o no se ve.
   * @throws DocumentoInvalido, ExistenciaNegativa, MesCerrado, BodegaEnConteo, RecalculoCambiaSalidaDeObra.
   */
  ejecutar(operador: Operador, orden: Datos): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const registro = await this.registrar(operador, orden);
      const respuesta = await this.respuestaDe(operador, registro);
      await publicadorEventos.publicar(registro.eventosDeRecalculo);
      return respuesta;
    });
  }

  private async registrar(operador: Operador, orden: Datos): Promise<ResultadoDeRegistro> {
    const { almacen, documentos, catalogos } = this.dependencias;
    const deLaEntrada = await almacen.movimientosDelDocumento(orden.documentoDeEntradaId);
    await almacen.bloquear(deLaEntrada.map((m) => m.articuloId));
    const entrada = await documentos.buscar(orden.documentoDeEntradaId);
    const esDelLote =
      entrada?.clase === 'entrada_de_produccion' &&
      entrada.estado === 'vigente' &&
      entrada.moduloDeOrigen === orden.origen.modulo &&
      entrada.documentoDeOrigenId === orden.loteDeOrigenId;
    if (!esDelLote) throw new EntradasDeOrigenInvalidas();
    const entradas = deLaEntrada.map((m) => ({ movimientoId: m.id, articuloId: m.articuloId, loteId: m.loteId }));
    const plan = planDeCorreccionDeProduccion({ ...orden, entradas });
    const ids = [...new Set(plan.renglones.map((renglon) => renglon.articuloId))];
    const articulos = new Map((await catalogos.articulos(ids)).map((articulo) => [articulo.id, articulo]));
    return this.registrador.registrar(operador, { plan, articulos });
  }

  /** El costo de una salida a obra ya se mandó al activo: una corrección no puede cambiarlo. */
  private async exigirSinObras(documentoId: string): Promise<void> {
    const { almacen } = this.dependencias;
    const filas = await almacen.repartosPorSalidaDelDocumento(documentoId);
    const destinos = await almacen.destinosDeMovimientos(filas.map((fila) => fila.movimientoDeSalidaId));
    const deObra = [...new Set(destinos.filter(esDeObra).map((destino) => destino.documentoId))];
    if (deObra.length === 0) return;
    const visibles = await almacen.documentosVisibles(deObra);
    throw new RecalculoCambiaSalidaDeObra(visibles, visibles.length < deObra.length);
  }

  private async respuestaDe(operador: Operador, registro: ResultadoDeRegistro): Promise<Orden['respuesta']> {
    const { documento, movimientos } = registro;
    await this.exigirSinObras(documento.id);
    const { repartos } = await new EmisorDeCostos(this.dependencias).repartosDelDocumento({
      documentoId: documento.id,
      fecha: documento.fecha,
      movimientos: movimientos.filter((m) => m.tipo === 'valor'),
    });
    const politica = await this.dependencias.politicaContable.deAjustes(operador);
    const deCantidad = movimientos
      .filter((m) => m.tipo !== 'valor')
      .map((m) => ({ movimientoDeEntradaId: m.movimientoDeOrigenId!, movimientoId: m.id }));
    return { documentoId: documento.id, movimientos: deCantidad, repartos, ...politica };
  }
}
