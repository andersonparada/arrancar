import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ClaveDeCapturaRepetida } from '../../errores.js';
import type { OrdenDto, PermisosDePerdidas, SolicitudDeOrden, VistaDeOrdenes } from '../../dto/orden.dto.js';
import { anotarPerdidas } from './anotar-perdidas.js';
import { ordenDe, productosDe, repartirElCosto } from './armar-la-orden.js';
import { CORRELATIVO_DE_ORDENES, type DependenciasDeOrdenes } from './dependencias-de-ordenes.js';
import { eventoDeOrdenTerminada } from './evento-de-orden-terminada.js';
import type { LotePreparado, PedidoDeLote } from './lote-preparado.js';
import { MovedorDeExistencias, type Movimientos, type Salida } from './mover-existencias.js';
import { PreparadorDeLote } from './preparar-lote.js';
import { ordenParaVer } from './recortar-orden.js';

export interface PedidoDeRegistro extends PedidoDeLote {
  permisos: PermisosDePerdidas;
}

export interface OrdenRegistrada {
  orden: OrdenDto;
  avisos: string[];
}

/** Sin productos en un lote de un solo producto el resumen es el de siempre. */
function huellaDe({ claveDeCaptura: _clave, productos, ...contenido }: SolicitudDeOrden): string {
  const enviado = productos?.length ? { ...contenido, productos } : contenido;
  return createHash('sha256').update(JSON.stringify(enviado)).digest('hex');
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
    const { operador, vista } = pedido;
    const lote: LotePreparado = await this.preparador.preparar(pedido);
    const { numero, anio } = await correlativos.siguiente(CORRELATIVO_DE_ORDENES, lote.solicitud.fecha);
    const movimientos = { operador, lote, ordenId: Identificador.nuevo().valor, numero, anio };
    const { salida, entrada, costoTotal, avisos: delReparto } = await this.mover(movimientos);
    const conEntrada = { entrada, permisos: pedido.permisos };
    const perdidas = await anotarPerdidas(this.dependencias, movimientos, conEntrada);
    const nueva = {
      orden: ordenDe({ movimientos, salida, costoTotal, entrada, huella }),
      productos: productosDe(lote, entrada),
      consumos: salida.consumos,
      ajusteIds: perdidas.map((perdida) => perdida.ajusteId),
    };
    await repositorio.agregar(nueva, operador.empresaId);
    await publicadorDeEventos.publicar([eventoDeOrdenTerminada(operador, nueva, { salida, entrada })]);
    await this.anotarLoQueYaCambio(operador, salida);
    // Los avisos del reparto y de una pérdida hablan de dinero: quien no ve costos no los recibe.
    const deDinero = vista.verCostos ? [...delReparto, ...perdidas.flatMap((perdida) => perdida.avisos)] : [];
    const avisos = [...new Set([...lote.gastos.avisos, ...deDinero])];
    return { orden: await this.ficha(nueva.orden.id, vista), avisos };
  }

  /** Sale lo usado, se reparte lo que costó y entra lo que se hizo. */
  private async mover(movimientos: Movimientos) {
    const salida = await this.movedor.sacar(movimientos);
    const { gastos } = movimientos.lote;
    const costoTotal = salida.costo + gastos.manoDeObra + gastos.gastosIndirectos;
    const { costos, avisos } = repartirElCosto(movimientos.lote, costoTotal);
    const entrada = await this.movedor.meter(movimientos, costos);
    return { salida, entrada, costoTotal, avisos };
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
