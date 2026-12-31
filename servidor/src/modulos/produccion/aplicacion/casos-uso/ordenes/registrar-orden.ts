import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { deCantidad, deCentavos } from '../../../dominio/decimales.js';
import { ClaveDeCapturaRepetida } from '../../errores.js';
import type { OrdenDto, PermisosDePerdidas, SolicitudDeOrden, VistaDeOrdenes } from '../../dto/orden.dto.js';
import type { Orden, ProductoDeOrden } from '../../puertos/repositorio-de-ordenes.js';
import { anotarPerdidas } from './anotar-perdidas.js';
import { CORRELATIVO_DE_ORDENES, type DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { eventoDeOrdenTerminada } from './evento-de-orden-terminada.js';
import { MovedorDeExistencias, type Entrada, type Movimientos, type Salida } from './mover-existencias.js';
import { PreparadorDeLote, type LotePreparado, type PedidoDeLote } from './preparar-lote.js';
import { ordenParaVer } from './recortar-orden.js';

export interface PedidoDeRegistro extends PedidoDeLote {
  permisos: PermisosDePerdidas;
}

export interface OrdenRegistrada {
  orden: OrdenDto;
  avisos: string[];
}

interface Hecho {
  movimientos: Movimientos;
  salida: Salida;
  entrada: Entrada | null;
  huella: string;
}

const huellaDe = ({ claveDeCaptura: _clave, ...contenido }: SolicitudDeOrden) =>
  createHash('sha256').update(JSON.stringify(contenido)).digest('hex');

function ordenDe({ movimientos, salida, entrada, huella }: Hecho): Orden {
  const { lote, ordenId, numero, anio } = movimientos;
  const { solicitud, version, tanda, gastos } = lote;
  return {
    ...{ id: ordenId, anio, numero, claveDeCaptura: solicitud.claveDeCaptura, huellaDeCaptura: huella },
    ...{ versionId: version.id, fecha: solicitud.fecha },
    bodegaDeInsumosId: solicitud.bodegaDeInsumosId,
    bodegaDeProductoId: solicitud.bodegaDeProductoId,
    cantidadPreparada: deCantidad(tanda.preparada),
    cantidadProducida: deCantidad(tanda.producida),
    cantidadDanada: deCantidad(tanda.danada),
    manoDeObra: deCentavos(gastos.manoDeObra),
    gastosIndirectos: deCentavos(gastos.gastosIndirectos),
    costoDeInsumos: deCentavos(salida.costo),
    costoTotal: deCentavos(salida.costo + gastos.manoDeObra + gastos.gastosIndirectos),
    costoEsperado: lote.costoEsperado,
    loteId: entrada?.loteId ?? null,
    venceEl: entrada?.venceEl ?? null,
    documentoDeSalidaId: salida.documentoId,
    documentoDeEntradaId: entrada?.documentoId ?? null,
    diferenciaConfirmada: solicitud.diferenciaConfirmada,
    notaDeDiferencia: solicitud.notaDeDiferencia,
    estado: 'terminada',
  };
}

/** Lo que dio el lote: nada si se perdió todo. */
function productosDe({ receta, version }: LotePreparado, orden: Orden, entrada: Entrada | null): ProductoDeOrden[] {
  if (!entrada) return [];
  const { cantidadProducida: cantidadBuena, cantidadDanada, costoTotal: costo, loteId, venceEl } = orden;
  return [
    {
      ...{ articuloId: receta.articuloId, unidadId: version.unidadId, clase: 'principal' as const },
      ...{ cantidadBuena, cantidadDanada, costo, loteId, venceEl, movimientoId: entrada.movimientoId },
    },
  ];
}

export class RegistrarOrden {
  private readonly preparador: PreparadorDeLote;
  private readonly movedor: MovedorDeExistencias;

  constructor(private readonly dependencias: DependenciasDeOrdenes) {
    this.preparador = new PreparadorDeLote(dependencias);
    this.movedor = new MovedorDeExistencias(dependencias);
  }

  /**
   * «Hice un lote», en una transacción. Repetir la misma clave con lo mismo devuelve el lote ya anotado.
   * @throws ClaveDeCapturaRepetida, FaltaExplicarLaDiferencia, RecetaSinVersionEnLaFecha y lo de Inventarios.
   */
  ejecutar(operador: Operador, pedido: Omit<PedidoDeRegistro, 'operador'>): Promise<OrdenRegistrada> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { claveDeCaptura } = pedido.solicitud;
      await repositorio.bloquearClave(operador.empresaId, claveDeCaptura);
      const huella = huellaDe(pedido.solicitud);
      const previa = await repositorio.porClave(claveDeCaptura);
      if (!previa) return this.registrar({ ...pedido, operador }, huella);
      if (previa.huellaDeCaptura !== huella) throw new ClaveDeCapturaRepetida();
      return { orden: await this.ficha(previa.id, pedido.vista), avisos: [] };
    });
  }

  private async registrar(pedido: PedidoDeRegistro, huella: string): Promise<OrdenRegistrada> {
    const { correlativos, repositorio, publicadorDeEventos } = this.dependencias;
    const { operador, vista, permisos } = pedido;
    const lote: LotePreparado = await this.preparador.preparar(pedido);
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_ORDENES, lote.solicitud.fecha);
    const movimientos = { operador, lote, ordenId: Identificador.nuevo().valor, numero, anio };
    const salida = await this.movedor.sacar(movimientos);
    const costoTotal = salida.costo + lote.gastos.manoDeObra + lote.gastos.gastosIndirectos;
    const entrada = await this.movedor.meter(movimientos, costoTotal);
    const conLote = { loteId: entrada?.loteId ?? null, permisos };
    const perdidas = await anotarPerdidas(this.dependencias, movimientos, conLote);
    const orden = ordenDe({ movimientos, salida, entrada, huella });
    const nueva = {
      orden,
      productos: productosDe(lote, orden, entrada),
      consumos: salida.consumos,
      ajusteIds: perdidas.map((perdida) => perdida.ajusteId),
    };
    await repositorio.agregar(nueva, operador.empresaId);
    await publicadorDeEventos.publicar([eventoDeOrdenTerminada(operador, nueva, { salida, entrada })]);
    await this.anotarLoQueYaCambio(operador, salida);
    // Los avisos de una pérdida hablan de IVA: quien no ve costos no los recibe.
    const dePerdidas = vista.verCostos ? perdidas.flatMap((perdida) => perdida.avisos) : [];
    const avisos = [...new Set([...lote.gastos.avisos, ...dePerdidas])];
    return { orden: await this.ficha(nueva.orden.id, vista), avisos };
  }

  /** Un lote con fecha anterior puede llegar después de un flete que ya le toca su parte. */
  private anotarLoQueYaCambio(operador: Operador, { consumos }: Salida): Promise<void> {
    const movimientos = consumos.flatMap((consumo) => consumo.movimientoId ?? []);
    return this.dependencias.diferencias.ejecutar(operador, { movimientos, documentos: [], eventoId: null });
  }

  private async ficha(id: string, vista: VistaDeOrdenes): Promise<OrdenDto> {
    const orden = await this.dependencias.consultas.obtener(id);
    // Si la clave es de un lote de una bodega que no ve, es como si fuera de otro.
    if (!orden) throw new ClaveDeCapturaRepetida();
    return ordenParaVer(orden, vista);
  }
}
