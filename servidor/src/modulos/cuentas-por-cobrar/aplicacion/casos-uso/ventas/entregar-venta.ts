import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { CarteraAlEntregar } from '../../apoyo/ventas/cartera-al-entregar.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import { CreditoDeVenta } from '../../apoyo/ventas/credito-de-venta.js';
import { dejarRastroDeLaEntrega } from '../../apoyo/ventas/rastro-de-entrega.js';
import { exigirQuienVende } from '../../apoyo/ventas/exigir-quien-vende.js';
import { ResolutorDeCobroDirecto } from '../../apoyo/ventas/resolutor-de-cobro-directo.js';
import { DescargaDeVenta, type DescargaHecha } from '../../apoyo/ventas/descarga-de-venta.js';
import {
  RevisorDeEntrega,
  type DependenciasDeEntrega,
  type EntregaRevisada,
} from '../../apoyo/ventas/revision-de-entrega.js';
import type { SolicitudDeEntrega, VentaDto } from '../../dto/venta.dto.js';
import { CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';
import type { PagoParaGuardar } from '../../puertos/puertos-de-ventas.js';

interface Entrega {
  operador: Operador;
  solicitud: SolicitudDeEntrega;
  revisada: EntregaRevisada;
  fecha: string;
}

export class EntregarVenta extends CasoDeUsoConFuncion<SolicitudDeEntrega, VentaDto, AsignacionesDelUsuario> {
  readonly requisito = segunLaOperacion(
    'Entregar un pedido exige las funciones que ese pedido use (cartera y crédito) y escribe en la caja y la cartera',
  );

  private readonly revisor: RevisorDeEntrega;
  private readonly descargas: DescargaDeVenta;
  private readonly cartera: CarteraAlEntregar;

  constructor(private readonly dependencias: DependenciasDeEntrega) {
    super(dependencias.guardia);
    const autorizaciones = new AutorizacionesDeVenta(dependencias.autorizaciones);
    this.revisor = new RevisorDeEntrega(dependencias, {
      credito: new CreditoDeVenta(dependencias, autorizaciones),
      cobrosDirectos: new ResolutorDeCobroDirecto(dependencias, autorizaciones),
    });
    this.descargas = new DescargaDeVenta(dependencias);
    this.cartera = new CarteraAlEntregar(dependencias);
  }

  protected override async antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    exigirQuienVende(operador);
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /**
   * Entrega un pedido: descarga la mercadería, cobra lo que falte, crea el cargo si hay anticipo o crédito y avisa que
   * ya es una venta. Una segunda entrega del mismo pedido se rechaza, así un doble toque no cobra dos veces.
   * @throws SuperaccesoNoVende, RecursoNoEncontrado, PedidoNoEntregable, PagoNoCuadra, TurnoNoAbierto, CreditoNoDisponible,
   * LimiteDeCreditoExcedido, MotivoDeControlObligatorio, SinExistencia y las reglas de la descarga.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeEntrega,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    const fecha = await this.dependencias.reloj.hoy(operador);
    const revisada = await this.revisor.revisar({ operador, solicitud, asignaciones, fecha });
    await this.entregarYRastrear({ operador, solicitud, revisada, fecha });
    const venta = await this.dependencias.consultas.obtener(solicitud.ventaId);
    const recibos = await recibosDeLaVenta(this.dependencias.cartera, solicitud.ventaId);
    return { ...venta, recibos, avisos: revisada.avisos };
  }

  private async entregarYRastrear(entrega: Entrega): Promise<void> {
    const { operador, revisada, fecha } = entrega;
    const pagos = await this.cobrar(revisada);
    const descarga = await this.descargar(entrega);
    await this.entregar(entrega, descarga);
    const cartera = await this.cartera.registrar(operador, {
      ...{ pedido: revisada.pedido, fecha, pagos },
      esDirecta: revisada.caja.esDirecta,
    });
    await dejarRastroDeLaEntrega(this.dependencias, { operador, revisada, fecha, pagos, descarga, cartera });
  }

  private async cobrar({ pedido, turnoId, pagos }: EntregaRevisada): Promise<PagoParaGuardar[]> {
    const nuevos = pagos.map((pago) => ({ ...pago, id: randomUUID() }));
    if (nuevos.length > 0) await this.dependencias.pedidos.agregarPagos(pedido, turnoId, nuevos);
    return nuevos;
  }

  private async descargar({ operador, solicitud, revisada, fecha }: Entrega): Promise<DescargaHecha> {
    const { pedido, caja, controlaExistencias } = revisada;
    const lotes = new Map(solicitud.lotes.map((lote) => [lote.lineaId, lote.loteId]));
    const { sinExistencia } = await this.dependencias.controles.de(operador);
    return this.descargas.descargar({
      ...{ operador, ventaId: pedido.id, caja, fecha, sinExistencia },
      lineas: controlaExistencias
        ? pedido.lineas.map((linea) => ({ ...linea, loteId: lotes.get(linea.id) ?? null }))
        : [],
    });
  }

  private entregar({ revisada, fecha }: Entrega, descarga: DescargaHecha): Promise<void> {
    const { pedido } = revisada;
    const { motivo, ...fiscal } = revisada.fiscal;
    return this.dependencias.pedidos.entregar(pedido.id, {
      ...fiscal,
      entregadaEn: this.dependencias.ahora(),
      fechaDeEntrega: fecha,
      motivoDeControl: motivo.motivo,
      motivoDeControlTexto: motivo.texto,
      documentoDeInventarioId: descarga.documentoId,
      costoAlRegistrar: descarga.costo,
      lineas: pedido.lineas.flatMap((linea) => {
        const hecha = descarga.lineas.get(linea.orden);
        return hecha ? [{ id: linea.id, ...hecha }] : [];
      }),
    });
  }
}
