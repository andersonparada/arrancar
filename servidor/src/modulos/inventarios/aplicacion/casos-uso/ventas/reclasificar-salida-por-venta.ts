import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { AjustePorVentaAnulada } from './reclasificacion/ajuste-por-venta-anulada.js';
import type {
  DatosDeReclasificacion,
  DependenciasDeReclasificacion,
  SalidaPorReemplazar,
} from './reclasificacion/dependencias.js';
import { exigirPermisos } from './reclasificacion/exigir-permisos.js';
import { QuitadorDeSalida } from './reclasificacion/quitar-salida.js';
import { comoDocumentoDeReemplazo, yaReclasificado } from './reclasificacion/reclasificados.js';
import { SalidaEspecialPorVentaAnulada } from './reclasificacion/salida-especial-por-venta-anulada.js';
import { salidasPorReemplazar } from './reclasificacion/salidas-por-reemplazar.js';

type Respuesta = OrdenesEntreModulos['inventarios.reclasificar_salida_por_venta']['respuesta'];

interface Acumulado extends Respuesta {
  eventos: EventoDominio[];
}

/**
 * La orden `inventarios.reclasificar_salida_por_venta` (VCJ-4j): la mercadería de una venta anulada no volvió, así que
 * la salida por venta se quita y en su lugar queda, con fecha de hoy y por la misma cantidad, un ajuste de faltante ya
 * aprobado o una salida especial. Todo en la transacción de la anulación: si algo falla, la venta sigue vigente.
 */
export class ReclasificarSalidaPorVenta {
  private readonly quitador: QuitadorDeSalida;
  private readonly ajuste: AjustePorVentaAnulada;
  private readonly especial: SalidaEspecialPorVentaAnulada;

  constructor(private readonly dependencias: DependenciasDeReclasificacion) {
    this.quitador = new QuitadorDeSalida(dependencias);
    this.ajuste = new AjustePorVentaAnulada(dependencias);
    this.especial = new SalidaEspecialPorVentaAnulada(dependencias);
  }

  /**
   * Idempotente por origen. Publica `documento_anulado` o `devolucion_de_venta`, `costo_recalculado` si hubo, y
   * `ajuste_aprobado` o `salida_especial`.
   * @throws FaltaPermisoParaReclasificar, SalidaYaReclasificada, SoporteNoValido, SoporteSinNumero.
   * @throws RecursoNoEncontrado, SalidaConDevoluciones, MesCerrado, BodegaEnConteo, ElementoInactivo.
   */
  ejecutar(operador: Operador, datos: DatosDeReclasificacion): Promise<Respuesta> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Antes de los candados del kardex: la consulta de permisos usa otra conexión.
      await exigirPermisos(this.dependencias, operador, datos);
      const { eventos, ...respuesta } = await this.reclasificar(operador, datos);
      await publicadorEventos.publicar(eventos);
      return { ...respuesta, avisos: [...new Set(respuesta.avisos)] };
    });
  }

  private async reclasificar(operador: Operador, datos: DatosDeReclasificacion): Promise<Acumulado> {
    const total: Acumulado = { documentos: [], requiereFactura: false, avisos: [], eventos: [] };
    const origenes: string[] = [];
    for (const origenId of [...new Set(datos.origenes)]) {
      const hecho = await yaReclasificado(this.dependencias, datos, origenId);
      if (!hecho) origenes.push(origenId);
      else {
        total.documentos.push(hecho.documento);
        total.requiereFactura ||= hecho.requiereFactura;
      }
    }
    if (origenes.length > 0) await this.reemplazar(operador, { ...datos, origenes }, total);
    return total;
  }

  private async reemplazar(operador: Operador, datos: DatosDeReclasificacion, total: Acumulado): Promise<void> {
    const { hecho } = datos;
    const numeros = hecho.tipo === 'merma' ? await this.ajuste.reservar(operador, datos, hecho) : [];
    const salidas = await salidasPorReemplazar(this.dependencias, datos);
    for (const [indice, salida] of salidas.entries()) {
      // Primero se quita y después se registra: al revés, la existencia pasaría por negativo.
      total.eventos.push(...(await this.quitador.quitar(operador, datos, salida)));
      if (salida.renglones.length === 0) continue;
      await this.registrar(operador, { datos, salida, numero: numeros[indice] ?? 0 }, total);
    }
  }

  private async registrar(
    operador: Operador,
    pedido: { datos: DatosDeReclasificacion; salida: SalidaPorReemplazar; numero: number },
    total: Acumulado,
  ): Promise<void> {
    const { hecho } = pedido.datos;
    const { reemplazo, eventos } =
      hecho.tipo === 'merma'
        ? await this.ajuste.registrar(operador, pedido, hecho)
        : await this.especial.registrar(operador, pedido, hecho);
    const { documento, ajuste, avisos } = reemplazo;
    total.documentos.push(comoDocumentoDeReemplazo(pedido.salida.origenId, documento, ajuste));
    total.requiereFactura ||= documento.requiereFactura;
    total.avisos.push(...avisos);
    total.eventos.push(...eventos);
  }
}
