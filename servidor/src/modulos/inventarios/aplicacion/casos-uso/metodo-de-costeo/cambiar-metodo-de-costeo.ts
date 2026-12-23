import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import {
  revisarCambioDeMetodo,
  type CambioDeMetodo,
  type PedidoDeCambioDeMetodo,
} from '../../../dominio/cambio-de-metodo.js';
import {
  CambioDeMetodoConMesesCerrados,
  CambioDeMetodoNoPosterior,
  MetodoSinCambio,
  MetodoSinFijar,
} from '../../../dominio/errores-de-cambio-de-metodo.js';
import { MetodoDeCosteoCambiado } from '../../../dominio/eventos.js';
import type { CambioDeMetodoDto } from '../../dto/metodo-de-costeo.dto.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { RecalculadorDeArticulo } from '../../kardex/recalculador-de-articulo.js';
import type { MetodoGuardado } from '../../puertos/repositorio-de-metodos.js';
import type { DependenciasDeCambioDeMetodo } from './dependencias-de-metodo.js';
import { aFila, ObtenerPoliticaDeCosteo } from './obtener-politica-de-costeo.js';

interface ResultadoDelCambio {
  eventos: EventoDominio[];
  articulosRecalculados: number;
}

/**
 * Lo que el cambio exige de la historia: que un movimiento ya haya fijado el método (si no, se elige), que el método
 * sea otro y que el cambio rija después del último.
 */
function exigirCambioPosible(historia: readonly MetodoGuardado[], cambio: CambioDeMetodo): MetodoGuardado {
  const ultimo = historia[0];
  if (!ultimo || !historia.some((fila) => fila.fijadoEn !== null)) throw new MetodoSinFijar();
  if (ultimo.metodo === cambio.metodo) throw new MetodoSinCambio();
  if (cambio.desde <= ultimo.desde) throw new CambioDeMetodoNoPosterior(ultimo.desde, cambio.desde);
  return ultimo;
}

function avisoDelCambio(datos: {
  empresaId: string;
  fila: MetodoGuardado;
  anterior: MetodoGuardado;
  recalculado: boolean;
}): MetodoDeCosteoCambiado {
  const { empresaId, fila, anterior, recalculado } = datos;
  return new MetodoDeCosteoCambiado({
    empresaId,
    metodoDeCosteoId: fila.id,
    metodo: fila.metodo,
    metodoAnterior: anterior.metodo,
    desde: fila.desde,
    autorizacionSatNumero: fila.autorizacionSatNumero!,
    autorizacionSatFecha: fila.autorizacionSatFecha!,
    recalculado,
  });
}

export class CambiarMetodoDeCosteo {
  private readonly recalculador: RecalculadorDeArticulo;

  constructor(private readonly dependencias: DependenciasDeCambioDeMetodo) {
    this.recalculador = new RecalculadorDeArticulo(dependencias.almacen, dependencias.metodos);
  }

  /**
   * Cambia el método de costeo con la autorización de la SAT (§3.3, §6.13). Rige desde el 1 de enero del año siguiente
   * al de la autorización (V-1). Si ya hay movimientos desde esa fecha (autorización registrada tarde), todos los meses
   * desde entonces deben estar abiertos y cada artículo se costea de nuevo con el método nuevo; si no, solo se guarda.
   * La existencia pasa con el mismo valor: el ajuste del cambio lo hace el contador en Contabilidad (P-1 = a).
   * Audita con la fila anterior y publica `metodo_cambiado` (y `costo_recalculado` si alguna salida cambió).
   * @throws MetodoSinFijar si ningún movimiento ha usado el método todavía.
   * @throws CambioDeMetodoSinAutorizacion si el número o la fecha de la autorización no valen.
   * @throws MetodoSinCambio si el método pedido ya es el vigente.
   * @throws CambioDeMetodoNoPosterior si ya hay un cambio que rige desde esa fecha o desde otra posterior.
   * @throws CambioDeMetodoConMesesCerrados con los meses por reabrir si hay movimientos y algún mes está cerrado.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeCambioDeMetodo): Promise<CambioDeMetodoDto> {
    const { unidadDeTrabajo, publicadorEventos, reloj } = this.dependencias;
    const cambio = revisarCambioDeMetodo(pedido, await reloj.hoy(operador));
    const resultado = await unidadDeTrabajo.ejecutar(operador, async () => {
      const hecho = await this.cambiar(operador, cambio);
      await publicadorEventos.publicar(hecho.eventos);
      return hecho;
    });
    const politica = await new ObtenerPoliticaDeCosteo(this.dependencias).ejecutar(operador);
    return { ...politica, articulosRecalculados: resultado.articulosRecalculados };
  }

  private async cambiar(operador: Operador, cambio: CambioDeMetodo): Promise<ResultadoDelCambio> {
    const { almacen, metodos } = this.dependencias;
    // Primero el kardex entero (el mismo orden que quien registra: cierre, artículos, política): ningún registro
    // en curso puede costear con el método viejo un artículo que este cambio no vio.
    await almacen.bloquearTodoElKardex();
    await metodos.bloquearPolitica();
    const anterior = exigirCambioPosible(await metodos.listar(), cambio);
    const articulos = await this.articulosPorRecalcular(cambio.desde);
    const fila = this.filaNueva(cambio, articulos.length > 0);
    await metodos.agregar(fila);
    await this.auditar(fila, anterior);
    const eventos = await this.recalcular(operador, { fila, articulos });
    const aviso = avisoDelCambio({ empresaId: operador.empresaId, fila, anterior, recalculado: articulos.length > 0 });
    return { eventos: [aviso, ...eventos], articulosRecalculados: articulos.length };
  }

  private auditar(fila: MetodoGuardado, anterior: MetodoGuardado): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: 'inventarios.metodos-de-costeo',
      registroId: fila.id,
      accion: 'cambiar_metodo',
      anterior: aFila(anterior),
      motivo: fila.motivo,
    });
  }

  /** Los artículos con movimientos desde que rige el cambio; si los hay, los meses de ahí en adelante deben estar abiertos. */
  private async articulosPorRecalcular(desde: string): Promise<string[]> {
    const { almacen, cierres } = this.dependencias;
    const antes = await almacen.articulosConMovimientosDesde(desde);
    await almacen.bloquear(antes);
    const articulos = await almacen.articulosConMovimientosDesde(desde);
    if (articulos.length === 0) return articulos;
    await almacen.bloquear(articulos);
    const meses = await cierres.cerradosDesde(desde);
    if (meses.length > 0) throw new CambioDeMetodoConMesesCerrados(desde, meses);
    return articulos;
  }

  private filaNueva(cambio: CambioDeMetodo, yaSeUsa: boolean): MetodoGuardado {
    return {
      id: randomUUID(),
      metodo: cambio.metodo,
      desde: cambio.desde,
      fijadoEn: yaSeUsa ? new Date() : null,
      autorizacionSatNumero: cambio.autorizacionSatNumero,
      autorizacionSatFecha: cambio.autorizacionSatFecha,
      motivo: cambio.motivo,
    };
  }

  private async recalcular(
    operador: Operador,
    datos: { fila: MetodoGuardado; articulos: readonly string[] },
  ): Promise<EventoDominio[]> {
    const { fila, articulos } = datos;
    const eventos: EventoDominio[] = [];
    for (const articuloId of articulos) {
      const cambios = await this.recalculador.recalcular({
        articuloId,
        metodo: fila.metodo,
        causa: 'cambio_de_metodo',
        metodoDeCosteoId: fila.id,
        movimientosNuevos: new Set(),
      });
      const pedido = { causa: 'cambio_de_metodo', documentoId: null, fecha: fila.desde, cambios };
      const evento = await new EmisorDeCostos(this.dependencias).recalculo(operador, pedido);
      if (evento) eventos.push(evento);
    }
    return eventos;
  }
}
