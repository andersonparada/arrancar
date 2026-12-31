import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { SolicitudDelDocumento } from '../../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { atascoDeLaAnulacion } from '../../../../dominio/atasco-de-la-anulacion.js';
import {
  facturaElectronicaDe,
  TRAMITE_EN_ESPERA,
  type AnulacionPedidaAlCertificador,
  type FacturaElectronicaDto,
  type VentaConCertificadorLeida,
} from '../../../../dominio/factura-electronica.js';
import type { AjustesDeFacturas } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type {
  FacturaElectronicaDeVentas,
  FacturasDeVentas,
  NotasDeDevoluciones,
  VentasConCertificadorLeidas,
} from '../../../puertos/puertos-de-factura-electronica.js';
import { devolucionesDeLaFactura } from './notas-de-devoluciones.js';
import type { NotasDeVenta } from '../../../puertos/puertos-de-notas-de-venta.js';
import type { TramitesFel } from '../../../puertos/puertos-de-tramites-fel.js';

const PUEDE = { puedeDevolver: true } as const;

const ENTREGADA_Y_CERTIFICADA = ({ estado, estadoFiscal, fechaDeEntrega }: VentaConCertificadorLeida) =>
  estado === 'vigente' && estadoFiscal === 'certificado' && !!fechaDeEntrega;

const sePuedeDevolver = (
  venta: VentaConCertificadorLeida,
  anulacion: AnulacionPedidaAlCertificador | null,
  { devolucion }: Pick<FacturaElectronicaDto, 'devolucion'>,
): boolean => {
  // La rechazada por la SAT no se devuelve: primero se sustituye.
  if (!ENTREGADA_Y_CERTIFICADA(venta) || venta.rechazadaPorLaSat || devolucion?.estado === 'en_tramite') return false;
  return !anulacion || anulacion.estado === 'rechazado' || anulacion.estado === 'hecho';
};

/** La que la SAT no aceptó y nadie ha visto; la cancelada sin salir no pide nada. */
const porEntenderDe = (solicitud: SolicitudDelDocumento | null): { porEntender?: true } =>
  solicitud?.estado === 'rechazada' && !solicitud.atendida ? { porEntender: true } : {};

/** Con notas o devoluciones vivas, la rechazada solo se puede cerrar. */
const soloCerrar = (factura: FacturaElectronicaDto): FacturaElectronicaDto['acciones'] => ({
  ...{ anular: false, corregir: false, emitirConFechaDeHoy: false },
  ...(factura.acciones.cerrarSinFactura && { cerrarSinFactura: true as const }),
});

export interface DependenciasDeLectura {
  modulos: { estanActivos(operador: Operador): Promise<boolean> };
  ventas: VentasConCertificadorLeidas;
  facturas: FacturasDeVentas;
  ajustes: Pick<AjustesDeFacturas, 'plazoDeEmision'>;
  reloj: { hoy(operador: Operador): Promise<string> };
  tramites: Pick<TramitesFel, 'ultimoDeLaVenta' | 'conNotaDeLaVenta'>;
  notas: NotasDeDevoluciones;
  notasDeVenta: Pick<NotasDeVenta, 'deLaVenta'>;
}

/** Corre dentro de la unidad de trabajo de quien lee la venta. */
export class LectorDeFacturaElectronica implements FacturaElectronicaDeVentas {
  constructor(private readonly dependencias: DependenciasDeLectura) {}

  async de(operador: Operador, ventaId: string): Promise<FacturaElectronicaDto | null> {
    const { modulos, ventas, facturas, ajustes, reloj } = this.dependencias;
    const venta = await ventas.leer(ventaId);
    if (!venta || !(await modulos.estanActivos(operador))) return null;
    const solicitud = await facturas.solicitud(operador, ventaId);
    const anulacion = await this.anulacionPedida(operador, ventaId);
    const momento = { hoy: await reloj.hoy(operador), plazo: await ajustes.plazoDeEmision(operador), anulacion };
    const factura = facturaElectronicaDe(venta, solicitud, momento);
    const devoluciones = await devolucionesDeLaFactura(this.dependencias, operador, ventaId);
    if (factura.acciones.cerrarSinFactura && (await this.tieneNotas(ventaId, devoluciones))) {
      return { ...factura, ...devoluciones, acciones: soloCerrar(factura) };
    }
    if (await this.esperaUnaNota(ventaId)) {
      return { ...factura, ...devoluciones, acciones: { ...factura.acciones, anular: false } };
    }
    return { ...factura, ...devoluciones, ...(sePuedeDevolver(venta, anulacion, devoluciones) && PUEDE) };
  }

  async soloQuedaElXml(operador: Operador, ventaId: string): Promise<boolean> {
    const venta = await this.dependencias.ventas.leer(ventaId);
    if (venta?.estadoFiscal !== 'certificado') return false;
    return !(await this.dependencias.modulos.estanActivos(operador));
  }

  /** Con una nota de débito o rebaja esperando a la SAT, la venta ni se anula ni se devuelve. */
  private async esperaUnaNota(ventaId: string): Promise<boolean> {
    const notas = await this.dependencias.notasDeVenta.deLaVenta(ventaId);
    return notas.some((nota) => nota.estado === 'en_tramite');
  }

  private async tieneNotas(ventaId: string, { notas }: Pick<FacturaElectronicaDto, 'notas'>): Promise<boolean> {
    const deVenta = await this.dependencias.notasDeVenta.deLaVenta(ventaId);
    return !!notas?.length || deVenta.some((nota) => nota.estado !== 'rechazada');
  }

  private async anulacionPedida(operador: Operador, ventaId: string): Promise<AnulacionPedidaAlCertificador | null> {
    const { tramites, facturas } = this.dependencias;
    const tramite = await tramites.ultimoDeLaVenta(ventaId, 'anular_venta');
    if (!tramite) return null;
    const { estado, porQueFalta } = tramite;
    if (estado !== 'rechazado' && !TRAMITE_EN_ESPERA.includes(estado)) return { estado, porQueFalta };
    const solicitud = await facturas.solicitudDeAnulacion(operador, ventaId);
    if (estado === 'rechazado') return { estado, porQueFalta, ...porEntenderDe(solicitud) };
    const atasco = atascoDeLaAnulacion(solicitud);
    return { estado, porQueFalta, ...(atasco && { atasco }) };
  }
}
