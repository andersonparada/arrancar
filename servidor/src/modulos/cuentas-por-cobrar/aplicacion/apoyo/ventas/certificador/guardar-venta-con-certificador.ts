import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import { receptorDeLaVenta, type ReceptorDeLaVenta } from '../../../../dominio/receptor-de-factura.js';
import { VentaInvalida } from '../../../../dominio/errores-de-ventas.js';
import { ClaveYaGuardada } from '../../../errores-de-ventas.js';
import type { ClientesDeFacturas } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { VentaParaGuardar } from '../../../puertos/puertos-de-ventas.js';
import { armarVentaSinNumero, idsPara } from '../armar-venta-para-guardar.js';
import type { AutorizacionesDeVenta } from '../autorizaciones-de-venta.js';
import { CobrosDeVenta, type ReciboDeUnPagoDeVenta } from '../cobros-de-venta.js';
import { CORRELATIVO_DE_VENTAS_CON_FACTURA } from '../con-factura/dependencias-de-ventas-con-factura.js';
import { DescargaDeVenta, type DescargaHecha } from '../descarga-de-venta.js';
import { descargarLoEntregado } from '../descargar-lo-entregado.js';
import type { DependenciasDeVentas } from '../dependencias-de-ventas.js';
import { pagosDelEvento } from '../pagos-de-los-eventos.js';
import { auditarLoExcepcional, auditarVencidos, eventoDeVentaRegistrada } from '../rastro-de-venta.js';
import type { EntradaDeVenta, VentaPreparada } from '../venta-preparada.js';
import type { CertificacionDeLaVenta } from './certificacion-de-la-venta.js';

export type DependenciasDeGuardado = DependenciasDeVentas & {
  certificacion: CertificacionDeLaVenta;
  clientesDeFacturas: ClientesDeFacturas;
};

export interface VentaConCertificadorPorGuardar {
  entrada: EntradaDeVenta;
  preparada: VentaPreparada;
  nombreDelConsumidorFinal: string | null;
  ventaId: string;
  hashDelContenido: string;
}

interface VentaPorArmar {
  descarga: DescargaHecha;
  idsDeLineas: ReadonlyMap<number, string>;
  receptor: ReceptorDeLaVenta;
}

/**
 * La primera transacción: la venta, la existencia, los pagos y la solicitud de la factura (§8.2). El cargo y el recibo
 * nacen cuando el certificador responde; el anticipo de un pedido sí deja recibo hoy.
 */
export class GuardarVentaConCertificador {
  private readonly descargas: DescargaDeVenta;
  private readonly cobros: CobrosDeVenta;

  constructor(
    private readonly dependencias: DependenciasDeGuardado,
    autorizaciones: AutorizacionesDeVenta,
  ) {
    this.descargas = new DescargaDeVenta(dependencias, autorizaciones);
    this.cobros = new CobrosDeVenta({
      ...dependencias.cartera,
      publicadorEventos: dependencias.publicadorDeEventos,
      correlativos: dependencias.correlativos,
    });
  }

  /** @returns los avisos de lo que quedó por descargar. */
  async guardar(datos: VentaConCertificadorPorGuardar): Promise<string[]> {
    const { entrada, preparada, ventaId } = datos;
    const receptor = await this.receptorDe(datos);
    const idsDeLineas = idsPara(preparada.calculo.lineas);
    const descarga = await descargarLoEntregado(this.descargas, { entrada, preparada, ventaId, idsDeLineas });
    const venta = await this.armar(datos, { descarga, idsDeLineas, receptor });
    if (!(await this.dependencias.ventas.agregar(venta))) throw new ClaveYaGuardada();
    await auditarVencidos(this.dependencias.auditoria, ventaId, descarga.vencidos);
    const recibos = await this.anticipo(entrada, venta, preparada);
    await this.dependencias.certificacion.pedir(entrada.operador, ventaId);
    await this.dejarRastro(venta, preparada, recibos);
    return descarga.avisos;
  }

  /** @throws VentaInvalida si el cliente está inactivo. */
  private async receptorDe({ preparada, nombreDelConsumidorFinal }: VentaConCertificadorPorGuardar) {
    const { id } = preparada.cliente;
    if (!id) return receptorDeLaVenta(null, nombreDelConsumidorFinal);
    const ficha = await this.dependencias.clientesDeFacturas.ficha(id);
    if (ficha && !ficha.activo) throw new VentaInvalida('El cliente está inactivo: no se le puede facturar.');
    return receptorDeLaVenta(ficha, nombreDelConsumidorFinal);
  }

  private async armar(datos: VentaConCertificadorPorGuardar, hecho: VentaPorArmar): Promise<VentaParaGuardar> {
    const { entrada, preparada, hashDelContenido, ventaId } = datos;
    const { receptor, descarga, idsDeLineas } = hecho;
    const venta = armarVentaSinNumero({
      ...{ entrada, preparada, hashDelContenido, ventaId, descarga, idsDeLineas },
      vendidaEn: this.dependencias.ahora(),
    });
    const { numero, anio } = await this.dependencias.correlativos.siguiente(
      CORRELATIVO_DE_VENTAS_CON_FACTURA,
      preparada.fecha.fecha,
    );
    const forma = { ...(venta.fotoFiscal['forma'] as object), clase: 'formal' };
    const sinFicha = preparada.cliente.id === null;
    return {
      ...venta,
      ...(sinFicha ? { nombreDelCliente: receptor.nombre.slice(0, 200) } : {}),
      fotoFiscal: { ...venta.fotoFiscal, forma },
      ...{ clase: 'formal', estadoFiscal: 'por_certificar', certificacionId: null, cargoId: null },
      ...{ numeracionId: null, numeroImpreso: null, numero, anioDeNumero: anio },
      ...{ claseDeReceptor: receptor.clase, nitReceptor: receptor.identificacion, nombreDelReceptor: receptor.nombre },
    };
  }

  private anticipo(
    { operador }: EntradaDeVenta,
    venta: VentaParaGuardar,
    preparada: VentaPreparada,
  ): Promise<ReciboDeUnPagoDeVenta[]> {
    if (venta.entrega !== 'pendiente' || venta.pagos.length === 0) return Promise.resolve([]);
    return this.cobros.registrar(operador, {
      ...{ ventaId: venta.id, clienteId: preparada.cliente.id!, cajaId: venta.cajaId },
      esDirecta: preparada.caja.esDirecta,
      fecha: venta.fecha,
      pagos: venta.pagos,
      cargoId: null,
      anticipo: preparada.anticipo,
      claseDeRecibo: 'cobro',
    });
  }

  private async dejarRastro(
    venta: VentaParaGuardar,
    preparada: VentaPreparada,
    recibos: ReciboDeUnPagoDeVenta[],
  ): Promise<void> {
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
      eventoDeVentaRegistrada(guardada, {
        ...{ clase: 'formal', fiscal, cargoId: null, pagos, pendienteDeCertificar: true },
      }),
    ]);
  }
}
