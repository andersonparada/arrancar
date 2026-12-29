import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { lineaApartada, lineaRecibidaAMedias } from '../../../dominio/errores-de-respaldo.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { planDeRebaja, type EntradaParaRepartir } from '../../../dominio/rebaja.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeCostoAjustado } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import type { AlmacenDelKardex } from '../../puertos/almacen-del-kardex.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

type Orden = OrdenesEntreModulos['inventarios.respaldar_recibo'];
type Datos = Orden['datos'];
type Reparto = Orden['respuesta'];

interface LineaPorRebajar {
  linea: LineaDeCompra;
  montoCentavos: bigint;
}

/** Ni apartada ni recibida a medias: o nada ha entrado, o entró todo. */
function exigirEntera({ linea }: LineaPorRebajar): void {
  if (linea.descartada || (linea.restoCentavos ?? 0n) > 0n) throw lineaApartada(linea.documento);
  if (linea.aplicadoCentavos !== 0n && linea.aplicadoCentavos !== linea.costoCentavos)
    throw lineaRecibidaAMedias(linea.documento);
}

const fechaDeLaRebaja = (fecha: string, entradas: readonly EntradaParaRepartir[]): string =>
  entradas.reduce((ultima, entrada) => (entrada.fecha > ultima ? entrada.fecha : ultima), fecha);

/** Lo que valen hoy las existencias de esos artículos: sus movimientos menos el residuo que las salidas vaciaron. */
async function valorEnExistencia(almacen: AlmacenDelKardex, articuloIds: readonly string[]): Promise<bigint> {
  let valor = 0n;
  for (const articuloId of articuloIds) {
    for (const movimiento of await almacen.movimientosVigentes(articuloId)) {
      valor += movimiento.costoTotal;
      if (movimiento.tipo === 'salida') valor -= movimiento.montoAResultados;
    }
  }
  return valor;
}

/**
 * La factura de un recibo saca su IVA del costo de lo que ya entró: una `rebaja_de_costo` por línea, que el motor
 * reparte entre lo que sigue en bodega y lo que ya salió, con fecha de la factura (nunca antes de la entrada). Lo que
 * no ha entrado no se toca aquí: la línea queda con su costo neto. Corre en la transacción del Libro de compras.
 */
export class RespaldarRecibo {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeRecepciones) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  /** @throws CostoDelReciboOcupado si una línea está apartada o recibida a medias; MesCerrado si no se puede fechar. */
  ejecutar(operador: Operador, datos: Datos): Promise<Reparto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const lineas = await this.lineas(datos);
      lineas.forEach(exigirEntera);
      const reparto = { enBodegaCentavos: 0, yaUsadoCentavos: 0, sinRecibirCentavos: 0 };
      for (const porRebajar of lineas) await this.rebajar(operador, { datos, porRebajar, reparto });
      return reparto;
    });
  }

  /** Las líneas de inventario (o apartadas) del pedido; las demás son gasto y aquí no hay nada que hacer. */
  private async lineas({ lineas: pedidas }: Datos): Promise<LineaPorRebajar[]> {
    const ids = pedidas.map(({ lineaId }) => lineaId);
    await this.dependencias.lineas.bloquear(ids);
    const leidas = await this.dependencias.lineas.buscar(ids);
    return leidas
      .filter((linea) => linea.esInventario || linea.descartada)
      .map((linea) => ({
        linea,
        montoCentavos: BigInt(pedidas.find(({ lineaId }) => lineaId === linea.lineaId)!.montoCentavos),
      }));
  }

  /**
   * Lo que sigue en bodega es cuánto bajó el valor de las existencias; el resto ya había salido (también lo que el
   * recálculo mueve cuando la salida es del mismo día).
   */
  private async rebajar(
    operador: Operador,
    { datos, porRebajar, reparto }: { datos: Datos; porRebajar: LineaPorRebajar; reparto: Reparto },
  ): Promise<void> {
    const { linea, montoCentavos } = porRebajar;
    if (linea.aplicadoCentavos === 0n) {
      reparto.sinRecibirCentavos += Number(montoCentavos);
      return;
    }
    const entradas = await this.entradasDe(datos.reciboId, linea.lineaId);
    const ids = [...new Set(entradas.map((entrada) => entrada.articuloId))];
    await this.dependencias.almacen.bloquear(ids);
    const antes = await valorEnExistencia(this.dependencias.almacen, ids);
    await this.registrar(operador, datos, porRebajar);
    const enBodega = antes - (await valorEnExistencia(this.dependencias.almacen, ids));
    reparto.enBodegaCentavos += Number(enBodega);
    reparto.yaUsadoCentavos += Number(montoCentavos - enBodega);
  }

  private async entradasDe(reciboId: string, lineaId: string): Promise<EntradaParaRepartir[]> {
    const todas = await this.dependencias.recepciones.entradasDeLaFactura(reciboId);
    return todas.filter((entrada) => entrada.lineaDeCompraId === lineaId);
  }

  private async registrar(operador: Operador, datos: Datos, { linea, montoCentavos }: LineaPorRebajar) {
    const { catalogos, publicadorEventos } = this.dependencias;
    const entradas = await this.entradasDe(datos.reciboId, linea.lineaId);
    const ids = [...new Set(entradas.map((entrada) => entrada.articuloId))];
    const articulos = new Map((await catalogos.articulos(ids)).map((articulo) => [articulo.id, articulo]));
    const plan = planDeRebaja({
      fecha: fechaDeLaRebaja(datos.fecha, entradas),
      documentoDeCompraId: datos.reciboId,
      lineaDeCompraId: linea.lineaId,
      montoCentavos,
      base: 'valor',
      observaciones: 'IVA de la factura que llegó después del recibo',
      entradas,
    });
    const registro = await this.registrador.registrar(operador, { plan, articulos });
    const { documento, movimientos, eventosDeRecalculo } = registro;
    const pedido = { documentoId: documento.id, fecha: documento.fecha, movimientos };
    const desglose = await new EmisorDeCostos(this.dependencias).ajuste(operador, pedido);
    const lineasDeCompra = new Map([[linea.lineaId, linea]]);
    const evento = { empresaId: operador.empresaId, documento, movimientos, articulos, lineasDeCompra };
    await publicadorEventos.publicar([eventoDeCostoAjustado(evento, desglose), ...eventosDeRecalculo]);
  }
}
