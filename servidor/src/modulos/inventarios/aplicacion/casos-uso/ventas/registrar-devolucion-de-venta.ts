import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import {
  planDeDevolucionDeVenta,
  type RenglonDeVentaDevuelto,
  type SalidaDevolvible,
} from '../../../dominio/devolucion-de-venta.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import { eventoDeDevolucionDeVenta } from '../../kardex/eventos-contables.js';
import { ResolutorDeRenglones, type RenglonesResueltos } from '../../kardex/resolutor-de-renglones.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { respuestaDeOrden } from '../../kardex/respuesta-de-orden.js';

type Orden = OrdenesEntreModulos['inventarios.registrar_devolucion_de_venta'];

interface Resultado {
  respuesta: Orden['respuesta'];
  eventos: EventoDominio[];
}

/** Cada renglón con el artículo y el lote de su salida: la devolución siempre es de lo mismo que salió. */
const solicitados = (renglones: Orden['datos']['renglones'], salidas: readonly SalidaDevolvible[]) =>
  renglones.map((renglon, indice) => ({
    articuloId: salidas[indice]!.articuloId,
    loteId: salidas[indice]!.loteId,
    cantidad: renglon.cantidad,
    unidadId: renglon.unidadId ?? null,
    costoTotal: null,
  }));

/**
 * La orden `inventarios.registrar_devolucion_de_venta`: la mercadería vuelve a la bodega de su venta, al costo vigente de
 * la salida (A-15). El motor lo sigue: si una compra con fecha anterior cambia el costo de la venta, cambia el de la
 * devolución y el saldo y el costo de ventas quedan como si la venta nunca hubiera salido.
 */
export class RegistrarDevolucionDeVenta {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;

  constructor(private readonly dependencias: DependenciasDeVentas) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /**
   * Registra la entrada `devolucion_de_venta` ligada a su origen (la devolución del otro módulo, para que una venta pueda
   * devolverse en partes) y a las salidas que devuelve. **Idempotente** por origen, igual que la salida.
   * @throws RecursoNoEncontrado si una salida no existe, no es de una venta vigente o no se ve su bodega.
   * @throws DevolucionDeVentaMayorQueLaSalida, DevolucionDeVentaAntesDeLaSalida, DevolucionDeVentaDeVariasBodegas.
   * @throws MesCerrado, FechaAnteriorAlInicio, UnidadSinConversion, DocumentoInvalido.
   */
  async ejecutar(operador: Operador, orden: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { respuesta, eventos } = await this.registrar(operador, orden);
      await publicadorEventos.publicar(eventos);
      return respuesta;
    });
  }

  private async registrar(operador: Operador, orden: Orden['datos']): Promise<Resultado> {
    const { almacen, documentos } = this.dependencias;
    const ids = [...new Set(orden.renglones.map((renglon) => renglon.movimientoDeSalidaId))];
    await almacen.bloquear((await this.salidas(ids)).map((salida) => salida.articuloId));
    const existente = await documentos.buscarPorOrigen({ clase: 'devolucion_de_venta', ...orden.origen });
    if (existente) {
      const movimientos = await almacen.movimientosDelDocumento(existente.id);
      return { respuesta: respuestaDeOrden(existente, movimientos), eventos: [] };
    }
    return this.registrarNueva(operador, { orden, salidas: await this.salidas(ids) });
  }

  private async registrarNueva(
    operador: Operador,
    datos: { orden: Orden['datos']; salidas: readonly SalidaDevolvible[] },
  ): Promise<Resultado> {
    const { orden } = datos;
    const porId = new Map(datos.salidas.map((salida) => [salida.movimientoId, salida]));
    const salidas = orden.renglones.map((renglon) => porId.get(renglon.movimientoDeSalidaId)!);
    const resueltos = await this.resolutor.resolver(solicitados(orden.renglones, salidas));
    const devueltos: RenglonDeVentaDevuelto[] = resueltos.renglones.map((renglon, indice) => ({
      salida: salidas[indice]!,
      renglon,
    }));
    const plan = planDeDevolucionDeVenta({
      fecha: orden.fecha,
      origen: orden.origen,
      observaciones: orden.observaciones ?? null,
      renglones: devueltos,
    });
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    return this.resultado(operador, { registro, articulos: resueltos.articulos, salidas });
  }

  private resultado(
    operador: Operador,
    datos: {
      registro: ResultadoDeRegistro;
      articulos: RenglonesResueltos['articulos'];
      salidas: readonly SalidaDevolvible[];
    },
  ): Resultado {
    const { registro, articulos, salidas } = datos;
    const { documento, movimientos } = registro;
    const paraEventos = { empresaId: operador.empresaId, documento, movimientos, articulos };
    return {
      respuesta: respuestaDeOrden(documento, movimientos),
      eventos: [eventoDeDevolucionDeVenta(paraEventos, salidas), ...registro.eventosDeRecalculo],
    };
  }

  private async salidas(ids: readonly string[]): Promise<SalidaDevolvible[]> {
    const salidas = await this.dependencias.ventas.salidasDevolvibles(ids);
    if (salidas.length !== ids.length) throw new RecursoNoEncontrado('La salida de la venta');
    return salidas;
  }
}
