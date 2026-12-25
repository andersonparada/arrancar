import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import type { SolicitudDeVentaConFactura } from '../../../dto/venta-con-factura.dto.js';
import { ClaveYaGuardada } from '../../../errores-de-ventas.js';
import type { VentaParaGuardar } from '../../../puertos/puertos-de-ventas.js';
import { armarVentaSinNumero } from '../armar-venta-para-guardar.js';
import type { AutorizacionesDeVenta } from '../autorizaciones-de-venta.js';
import { CobrosDeVenta, type ReciboDeUnPagoDeVenta } from '../cobros-de-venta.js';
import { DescargaDeVenta, type DescargaHecha } from '../descarga-de-venta.js';
import { pagosDelEvento } from '../pagos-de-los-eventos.js';
import { auditarLoExcepcional, auditarVencidos, eventoDeVentaRegistrada } from '../rastro-de-venta.js';
import type { EntradaDeVenta, VentaPreparada } from '../venta-preparada.js';
import {
  CORRELATIVO_DE_VENTAS_CON_FACTURA,
  type DependenciasDeVentasConFactura,
} from './dependencias-de-ventas-con-factura.js';
import type { PreparacionConFactura } from './preparar-venta-con-factura.js';
import { RegistrarFacturaDeLaVenta, type FacturaDeLaVenta } from './registrar-factura-de-la-venta.js';

export interface VentaConFacturaPorGuardar {
  entrada: EntradaDeVenta;
  factura: SolicitudDeVentaConFactura;
  preparada: PreparacionConFactura;
  ventaId: string;
  hashDelContenido: string;
}

interface VentaYaGuardada {
  venta: VentaParaGuardar;
  preparada: VentaPreparada;
}

/** Escribe la venta ya revisada: la existencia, la factura, la venta, sus recibos y su rastro. */
export class GuardarVentaConFactura {
  private readonly descargas: DescargaDeVenta;
  private readonly facturas: RegistrarFacturaDeLaVenta;
  private readonly cobros: CobrosDeVenta;

  constructor(
    private readonly dependencias: DependenciasDeVentasConFactura,
    autorizaciones: AutorizacionesDeVenta,
  ) {
    this.descargas = new DescargaDeVenta(dependencias, autorizaciones);
    this.facturas = new RegistrarFacturaDeLaVenta(dependencias);
    this.cobros = new CobrosDeVenta({
      ...dependencias.cartera,
      publicadorEventos: dependencias.publicadorDeEventos,
      correlativos: dependencias.correlativos,
    });
  }

  /** @returns los avisos para quien vende. */
  async guardar(datos: VentaConFacturaPorGuardar): Promise<string[]> {
    const { entrada, factura, preparada: preparacion, ventaId } = datos;
    const descarga = await this.descargar(datos);
    const anotada = await this.facturas.registrar(entrada.operador, { factura, preparada: preparacion });
    const preparada: VentaPreparada = { ...preparacion, forma: anotada.forma };
    const venta = await this.armar(datos, { preparada, anotada, descarga });
    if (!(await this.dependencias.ventas.agregar(venta))) throw new ClaveYaGuardada();
    await auditarVencidos(this.dependencias.auditoria, ventaId, descarga.vencidos);
    const recibos = await this.cobrar(entrada, { venta, preparada });
    await this.dejarRastro({ venta, preparada }, recibos);
    return [...preparada.avisos, ...anotada.avisos];
  }

  private descargar({ entrada, preparada, ventaId }: VentaConFacturaPorGuardar) {
    const { operador, solicitud } = entrada;
    return this.descargas.descargar({
      operador,
      origenId: ventaId,
      caja: preparada.caja,
      fecha: preparada.fecha.fecha,
      lineas: preparada.calculo.lineas,
      sinExistencia: preparada.sinExistencia,
      vencidos: {
        politica: preparada.loteVencido,
        autorizacionId: solicitud.autorizacionDeLoteVencidoId,
        motivo: solicitud.motivoDeLoteVencido,
        motivoTexto: solicitud.motivoDeLoteVencidoTexto,
        referencia: solicitud.claveDeIdempotencia,
        clienteId: preparada.cliente.id,
        vendidoPor: operador.usuarioId,
      },
    });
  }

  /** El número interno de referencia se toma al final; el que se ve es el de la factura. */
  private async armar(
    { entrada, ventaId, hashDelContenido }: VentaConFacturaPorGuardar,
    hecho: { preparada: VentaPreparada; anotada: FacturaDeLaVenta; descarga: DescargaHecha },
  ): Promise<VentaParaGuardar> {
    const { preparada, anotada, descarga } = hecho;
    const vendidaEn = this.dependencias.ahora();
    const venta = armarVentaSinNumero({ entrada, preparada, hashDelContenido, vendidaEn, ventaId, descarga });
    const { numero, anio } = await this.dependencias.correlativos.siguiente(
      CORRELATIVO_DE_VENTAS_CON_FACTURA,
      preparada.fecha.fecha,
    );
    const forma = { ...(venta.fotoFiscal['forma'] as object), clase: 'formal' };
    return {
      ...venta,
      fotoFiscal: { ...venta.fotoFiscal, forma, numeroDeFactura: anotada.numeroDeFactura },
      ...{ clase: 'formal', estadoFiscal: 'transcrito' },
      ...{ certificacionId: anotada.certificacionId, cargoId: anotada.cargoId },
      ...{ numeracionId: null, numeroImpreso: null, numero, anioDeNumero: anio },
    };
  }

  /** Lo pagado al vender deja su recibo de cobro sobre el cargo de la factura, también de contado. */
  private cobrar({ operador }: EntradaDeVenta, { venta, preparada }: VentaYaGuardada) {
    if (venta.pagos.length === 0) return Promise.resolve([]);
    return this.cobros.registrar(operador, {
      ...{ ventaId: venta.id, clienteId: preparada.cliente.id!, cajaId: venta.cajaId },
      esDirecta: preparada.caja.esDirecta,
      fecha: venta.fecha,
      pagos: venta.pagos,
      cargoId: venta.cargoId,
      anticipo: null,
      claseDeRecibo: 'cobro',
    });
  }

  private async dejarRastro({ venta, preparada }: VentaYaGuardada, recibos: ReciboDeUnPagoDeVenta[]): Promise<void> {
    const { auditoria, paraVender, publicadorDeEventos } = this.dependencias;
    const guardada = { ventaId: venta.id, empresaId: venta.empresaId, preparada };
    await auditarLoExcepcional(auditoria, guardada);
    const pagos = await pagosDelEvento(paraVender, {
      pagos: venta.pagos.map(({ id, medioId, monto }) => ({ id, medioId, montoCentavos: aCentavos(monto) })),
      recibos,
      esDirecta: venta.claseDeCaja === 'directa',
    });
    const fiscal = { regimenIva: venta.regimenIva, regimenIsr: venta.regimenIsr };
    await publicadorDeEventos.publicar([
      eventoDeVentaRegistrada(guardada, { clase: 'formal', fiscal, cargoId: venta.cargoId, pagos }),
    ]);
  }
}
