import { AccesoDenegado, RecursoNoEncontrado } from '../../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { esDelPasado } from '../../../../dominio/anulacion-de-venta.js';
import type { AnulacionDeFactura } from '../../../../dominio/anulacion-de-venta-con-factura.js';
import {
  destinoParaGuardar,
  reclasificacionDe,
  type DestinoDeLaMercaderia,
} from '../../../../dominio/descarga-de-venta.js';
import { FacturaRechazadaPorLaSat } from '../../../../dominio/errores-de-facturas.js';
import { VentaRegularizada } from '../../../../dominio/errores-de-ventas.js';
import { exigirSinDevoluciones } from '../../../../dominio/venta-por-devolver.js';
import type { SolicitudDeAnulacion } from '../../../dto/venta.dto.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';
import { tienePermiso } from '../../../tiene-permiso.js';
import { autorizarAnulacion } from '../../autorizaciones/autorizar-anulacion.js';
import { anotarRegresos, rastroDeLaDevolucion, revisarSinCaja, type AnulacionSinCaja } from '../anulacion-sin-caja.js';
import { AnulacionDeLaFacturaDeVenta } from '../con-factura/anulacion-de-la-factura.js';
import { RECURSO_DE_VENTAS, type DependenciasDeAnularVenta } from '../dependencias-de-ventas.js';
import { DevolucionDeLaVenta, type DineroDeLaVenta } from '../dinero-de-la-venta.js';
import { eventoDeVentaAnulada } from '../evento-de-anulacion.js';
import { ReversionDeCartera, type RecibosDeLaVenta } from '../reversion-de-cartera.js';
import {
  ReversionDeDescarga,
  tieneMercaderia,
  type PedidoDeReversion,
  type ResultadoDeReversion,
} from '../reversion-de-descarga.js';

export const PERMISO_ANULAR_TURNO_CERRADO = 'cuentas-por-cobrar.ventas.anular-turno-cerrado';

/** La venta por anular, ya bloqueada. */
export interface PedidoDeEjecucion {
  operador: Operador;
  solicitud: SolicitudDeAnulacion;
  venta: VentaParaAnular;
  motivo: string;
  hoy: string;
  /** Lo que se hace con su factura; nulo en una venta que no la tiene o que ya se anuló en la SAT y en el libro. */
  factura: AnulacionDeFactura | null;
  /** El de quien, desde la bandeja, mandó registrar en un mes ya declarado lo que la SAT anuló. */
  motivoDelMesDeclarado?: string | null;
}

export interface Anulacion extends PedidoDeEjecucion {
  recibos: RecibosDeLaVenta;
  dinero: DineroDeLaVenta;
}

export interface RevisionDeLaAnulacion {
  anterior: object;
  sinCaja: AnulacionSinCaja | null;
}

export interface Autorizada {
  autorizadorId: string;
  aceptacionId: string | null;
}

/**
 * @returns la venta bloqueada, sin regularización ni devoluciones vigentes. La rechazada por la SAT solo si se dice.
 * @throws RecursoNoEncontrado, VentaRegularizada o VentaConDevoluciones
 */
export async function bloquearVentaPorAnular(
  { ventas, devolucionesDeVenta }: DependenciasDeAnularVenta,
  ventaId: string,
  { revisar, admiteLaRechazada = false }: { revisar: (venta: VentaParaAnular) => void; admiteLaRechazada?: boolean },
): Promise<VentaParaAnular> {
  const venta = await ventas.bloquearParaAnular(ventaId);
  if (!venta) throw new RecursoNoEncontrado('La venta');
  revisar(venta);
  if (await ventas.estaRegularizada(venta.id)) {
    const factura = await ventas.facturaQueLaCubre(venta.id);
    throw new VentaRegularizada(`Anule primero la factura ${factura ?? 'que la cubre'} en el Libro de ventas.`);
  }
  if (!admiteLaRechazada && (await ventas.estaRechazadaPorLaSat(venta.id))) throw new FacturaRechazadaPorLaSat();
  exigirSinDevoluciones(await devolucionesDeVenta.vigentesDeLaVenta(venta.id));
  return venta;
}

/** Lo de un turno cerrado o de un día anterior exige su permiso propio (§24.8-M). @returns si es del pasado. */
export function exigirPermisoDelMomento(
  { venta, dinero, hoy }: Anulacion,
  asignaciones: AsignacionesDelUsuario,
): boolean {
  if (!esDelPasado(venta, dinero.pagos, hoy)) return false;
  if (!tienePermiso(asignaciones, PERMISO_ANULAR_TURNO_CERRADO)) {
    throw new AccesoDenegado('Anular una venta de un turno cerrado o de un día anterior exige un permiso especial.');
  }
  return true;
}

/**
 * Los pasos de anular una venta, ya decidido que se puede: la usan la anulación directa y la de una factura del
 * certificador, que la corre cuando la SAT confirma con lo que se autorizó al pedirla. Todo en la transacción de quien
 * la llama.
 */
export class EjecucionDeLaAnulacion {
  private readonly reversion: ReversionDeDescarga;
  private readonly cartera: ReversionDeCartera;
  private readonly devolucion: DevolucionDeLaVenta;
  private readonly facturas: AnulacionDeLaFacturaDeVenta;

  constructor(private readonly dependencias: DependenciasDeAnularVenta) {
    this.reversion = new ReversionDeDescarga(dependencias);
    this.cartera = new ReversionDeCartera(dependencias);
    this.devolucion = new DevolucionDeLaVenta(dependencias);
    this.facturas = new AnulacionDeLaFacturaDeVenta(dependencias);
  }

  /** Los candados en el orden del módulo (venta, recibos, cargos, turno) antes de mirar nada. */
  async preparar(pedido: PedidoDeEjecucion): Promise<Anulacion> {
    const recibos = await this.cartera.bloquear(pedido.venta);
    const dinero = await this.devolucion.preparar(pedido.venta);
    return { ...pedido, recibos, dinero };
  }

  async revisar(anulacion: Anulacion): Promise<RevisionDeLaAnulacion> {
    const anterior = await this.dependencias.consultas.obtener(anulacion.venta.id);
    const sinCaja = await revisarSinCaja(this.dependencias, anulacion.operador, anulacion);
    return { anterior, sinCaja };
  }

  /** Gasta la autorización de la anulación y, si sale dinero de un turno ajeno, su aceptación. */
  async autorizar(
    anulacion: Anulacion,
    { delPasado, sinCaja }: { delPasado: boolean; sinCaja: AnulacionSinCaja | null },
  ): Promise<Autorizada> {
    const { operador, venta, solicitud } = anulacion;
    const autorizadorId = await autorizarAnulacion(this.dependencias, {
      ...{ operador, accion: sinCaja?.accion ?? 'anular_venta', referencia: venta.id },
      ...(sinCaja && { huella: sinCaja.hash, vetables: sinCaja.vetables }),
      caja: { id: venta.cajaId, clase: venta.claseDeCaja },
      montoEnCentavos: aCentavos(venta.total),
      autorizacionId: solicitud.autorizacionId,
      permisoDelPasado: delPasado ? PERMISO_ANULAR_TURNO_CERRADO : null,
      reclasificacion: tieneMercaderia(venta) ? reclasificacionDe(solicitud.mercaderia ?? null) : null,
      causa: solicitud.causa ?? null,
    });
    const aceptacionId = await this.devolucion.exigir({ ...anulacion, autorizadorId });
    return { autorizadorId, aceptacionId };
  }

  /** @returns los avisos para quien anula. */
  async ejecutar(
    anulacion: Anulacion,
    { anterior, sinCaja }: RevisionDeLaAnulacion,
    { autorizadorId, aceptacionId }: Autorizada,
  ): Promise<string[]> {
    const { avisos, destino, mercaderia } = await this.revertir(anulacion, autorizadorId);
    await this.cartera.revertir({ ...anulacion, regresos: sinCaja?.regresos }, anulacion.recibos);
    await anotarRegresos(this.dependencias.anulacionDirecta, sinCaja);
    const rastro = rastroDeLaDevolucion(sinCaja, { operador: anulacion.operador, autorizadorId });
    await this.anular(anulacion, {
      destino,
      sinCaja,
      anterior: { ...anterior, ...rastro, ...(mercaderia && { mercaderia }), ...anulacion.factura },
    });
    avisos.push(...(await this.facturas.anular(anulacion)));
    await this.devolucion.sacar({ ...anulacion, autorizadorId }, { ...anulacion, aceptacionId });
    await this.publicar({ ...anulacion, sinCaja });
    return avisos;
  }

  private revertir(
    { operador, solicitud, venta, motivo, hoy }: Anulacion,
    autorizadaPor: string,
  ): Promise<ResultadoDeReversion> {
    const mercaderia = solicitud.mercaderia ?? null;
    const pedido: PedidoDeReversion = { operador, venta, motivo, hoy, mercaderia, autorizadaPor };
    return this.reversion.revertir(pedido);
  }

  private async anular(
    anulacion: Anulacion,
    {
      anterior,
      destino,
      sinCaja,
    }: { anterior: object; destino: DestinoDeLaMercaderia | null; sinCaja: AnulacionSinCaja | null },
  ): Promise<void> {
    const { operador, venta, solicitud, motivo, hoy } = anulacion;
    const { ventas, auditoria, avisos } = this.dependencias;
    await avisos.avisarPorAnular(operador, venta.id);
    await ventas.anular(venta.id, {
      ...{ anuladoPor: operador.usuarioId, motivo, fechaDeAnulacion: hoy },
      autorizacionId: solicitud.autorizacionId,
      ...destinoParaGuardar(destino),
      devolucionDirecta: sinCaja?.devolucion ?? null,
    });
    await auditoria.registrar({ recurso: RECURSO_DE_VENTAS, registroId: venta.id, accion: 'anular', motivo, anterior });
  }

  private async publicar(anulacion: Anulacion & { sinCaja: AnulacionSinCaja | null }): Promise<void> {
    const { paraVender, publicadorDeEventos } = this.dependencias;
    await publicadorDeEventos.publicar([await eventoDeVentaAnulada(paraVender, anulacion)]);
  }
}
