import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import { VentaEntregada } from '../../../dominio/eventos-de-ventas.js';
import { AutorizacionesDeVenta } from '../../apoyo/ventas/autorizaciones-de-venta.js';
import { CarteraAlEntregar } from '../../apoyo/ventas/cartera-al-entregar.js';
import { recibosDeLaVenta } from '../../apoyo/ventas/cartera-de-venta.js';
import { CreditoDeVenta } from '../../apoyo/ventas/credito-de-venta.js';
import { RECURSO_DE_VENTAS } from '../../apoyo/ventas/dependencias-de-ventas.js';
import { DescargaDeVenta, type DescargaHecha } from '../../apoyo/ventas/descarga-de-venta.js';
import { lineasDeLaEntrega, lotesDeLaEntrega } from '../../apoyo/ventas/lineas-de-la-entrega.js';
import { auditarVencidos } from '../../apoyo/ventas/rastro-de-venta.js';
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
    this.revisor = new RevisorDeEntrega(dependencias, new CreditoDeVenta(dependencias, autorizaciones));
    this.descargas = new DescargaDeVenta(dependencias, autorizaciones);
    this.cartera = new CarteraAlEntregar(dependencias);
  }

  protected override antesDeAbrir(operador: Operador): Promise<AsignacionesDelUsuario> {
    return this.dependencias.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
  }

  /**
   * Entrega un pedido: descarga la mercadería, cobra lo que falte, crea el cargo si hay anticipo o crédito y avisa que
   * ya es una venta. Una segunda entrega del mismo pedido se rechaza, así un doble toque no cobra dos veces.
   * @throws RecursoNoEncontrado, PedidoNoEntregable, PagoNoCuadra, TurnoNoAbierto, CreditoNoDisponible,
   * LimiteDeCreditoExcedido, MotivoDeControlObligatorio, SinExistencia y las reglas de la descarga.
   */
  protected async correr(
    operador: Operador,
    solicitud: SolicitudDeEntrega,
    asignaciones: AsignacionesDelUsuario,
  ): Promise<VentaDto> {
    const revisada = await this.revisor.revisar({ operador, solicitud, asignaciones });
    const entrega = { operador, solicitud, revisada, fecha: await this.dependencias.reloj.hoy(operador) };
    const pagos = await this.cobrar(revisada);
    const descarga = await this.descargar(entrega);
    await this.entregar(entrega, descarga);
    await auditarVencidos(this.dependencias.auditoria, solicitud.ventaId, descarga.vencidos);
    await this.cartera.registrar(operador, { pedido: revisada.pedido, fecha: entrega.fecha, pagos });
    await this.dejarRastro(entrega, pagos);
    const venta = await this.dependencias.consultas.obtener(solicitud.ventaId);
    const recibos = await recibosDeLaVenta(this.dependencias.cartera, solicitud.ventaId);
    return { ...venta, recibos, avisos: revisada.credito.avisos };
  }

  private async cobrar({ pedido, turnoId, pagos }: EntregaRevisada): Promise<PagoParaGuardar[]> {
    const nuevos = pagos.map((pago) => ({ ...pago, id: randomUUID() }));
    if (turnoId && nuevos.length > 0) await this.dependencias.pedidos.agregarPagos(pedido, turnoId, nuevos);
    return nuevos;
  }

  private lineas({ solicitud, revisada }: Entrega) {
    return revisada.controlaExistencias ? lineasDeLaEntrega(revisada.pedido, solicitud.lotes) : [];
  }

  private async descargar(entrega: Entrega): Promise<DescargaHecha> {
    const { operador, solicitud, revisada, fecha } = entrega;
    const { pedido, caja } = revisada;
    const { sinExistencia, loteVencido } = await this.dependencias.controles.de(operador);
    return this.descargas.descargar({
      ...{ operador, origenId: pedido.id, caja, fecha, sinExistencia },
      lineas: this.lineas(entrega),
      vencidos: {
        politica: loteVencido,
        autorizacionId: solicitud.autorizacionDeLoteVencidoId,
        motivo: solicitud.motivoDeLoteVencido,
        motivoTexto: solicitud.motivoDeLoteVencidoTexto,
        referencia: pedido.id,
        clienteId: pedido.clienteId,
        vendidoPor: pedido.vendidaPor,
      },
    });
  }

  private entregar(entrega: Entrega, descarga: DescargaHecha): Promise<void> {
    const { pedido, motivo } = entrega.revisada;
    return this.dependencias.pedidos.entregar(pedido.id, {
      entregadaEn: this.dependencias.ahora(),
      motivoDeControl: motivo.motivo,
      motivoDeControlTexto: motivo.texto,
      documentoDeInventarioId: descarga.documentoId,
      costoAlRegistrar: descarga.costo,
      lotes: lotesDeLaEntrega(this.lineas(entrega)),
      lineas: pedido.lineas.flatMap((linea) => {
        const hecha = descarga.lineas.get(linea.orden);
        if (!hecha) return [];
        const { estado, costo, documentoId } = hecha;
        return [{ id: linea.id, estado, costo, documentoDeInventarioId: documentoId }];
      }),
    });
  }

  private async dejarRastro({ operador, revisada, fecha }: Entrega, pagos: PagoParaGuardar[]): Promise<void> {
    const { pedido, motivo, credito } = revisada;
    const { auditoria, publicadorDeEventos } = this.dependencias;
    if (pedido.motivoDeControl !== motivo.motivo || credito.limiteExcedido) {
      await auditoria.registrar({
        recurso: RECURSO_DE_VENTAS,
        registroId: pedido.id,
        accion: 'ajustar',
        motivo: 'Entrega del pedido',
        anterior: { motivoDeControl: pedido.motivoDeControl, limiteDeCredito: credito.limiteExcedido },
      });
    }
    await publicadorDeEventos.publicar([
      new VentaEntregada({
        ...{ empresaId: operador.empresaId, fecha, ventaId: pedido.id, condicion: pedido.condicion },
        clienteId: pedido.clienteId,
        totalCentavos: aCentavos(pedido.total),
        pagos: pagos.map((pago) => ({ medioId: pago.medioId, montoCentavos: aCentavos(pago.monto) })),
      }),
    ]);
  }
}
