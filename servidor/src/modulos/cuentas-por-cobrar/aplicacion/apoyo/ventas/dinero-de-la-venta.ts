import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { pagosPorDevolver, type PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import { DatosDeDevolucionIncompletos } from '../../../dominio/errores-de-devolucion-de-caja.js';
import type { Turno } from '../../../dominio/turno.js';
import type { SolicitudDeAnulacion } from '../../dto/venta.dto.js';
import type { VentaParaAnular } from '../../puertos/puertos-de-ventas.js';
import { SalidaPorDevolucion, type DineroPorDevolver } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { DependenciasDeAnularVenta } from './dependencias-de-ventas.js';

/** Lo que pasa con los pagos de la venta que se anula. */
export interface DineroDeLaVenta {
  pagos: PagoPorAnular[];
  /** El turno abierto de la caja, bloqueado; nulo en la venta directa o sin pagos. */
  turno: Turno | null;
  salidas: DineroPorDevolver[];
}

export interface AnulacionConDinero {
  operador: Operador;
  venta: VentaParaAnular;
  dinero: DineroDeLaVenta;
  solicitud: SolicitudDeAnulacion;
  autorizadorId: string;
}

interface Devuelta {
  motivo: string;
  hoy: string;
  aceptacionId: string | null;
}

const limpio = (texto: string | null | undefined) => texto?.trim() || null;

/** La referencia de la devolución y quién la recibió, sin espacios sobrantes. */
export const datosAnotados = ({ devolucion }: SolicitudDeAnulacion) => ({
  referencia: limpio(devolucion?.referencia),
  recibio: limpio(devolucion?.recibio),
});

/**
 * El dinero al anular una venta: lo de un turno abierto deja de contar; lo de un turno cerrado se devuelve por el turno
 * de hoy; en la venta directa solo se anota la referencia y quién lo recibió.
 */
export class DevolucionDeLaVenta {
  private readonly salida: SalidaPorDevolucion;

  constructor(private readonly dependencias: DependenciasDeAnularVenta) {
    this.salida = new SalidaPorDevolucion(dependencias);
  }

  /** Bloquea el turno de hoy y lee los pagos ya con ese candado puesto. */
  async preparar(venta: VentaParaAnular): Promise<DineroDeLaVenta> {
    const conTurno = venta.claseDeCaja !== 'directa';
    const turno = conTurno ? await this.salida.turnoDeLaCaja(venta.cajaId) : null;
    const pagos = await this.dependencias.ventas.pagosPorAnular(venta.id);
    const salidas = pagosPorDevolver(pagos).map((pago) => ({
      medioId: pago.medioId,
      esEfectivo: pago.esEfectivo,
      montoCentavos: pago.montoCentavos,
      pagoDeVentaId: pago.id,
      referencia: null,
    }));
    return { pagos, turno, salidas };
  }

  /**
   * Lo que se revisa antes de tocar nada: turno abierto, datos de la devolución y aceptación.
   * @throws TurnoDeDevolucionRequerido, DatosDeDevolucionIncompletos, AutorizacionRequerida o AutorizacionInvalida.
   */
  async exigir(anulacion: AnulacionConDinero): Promise<string | null> {
    const { operador, venta, dinero, solicitud, autorizadorId } = anulacion;
    this.exigirDatos(anulacion);
    if (dinero.salidas.length === 0) return null;
    return this.salida.exigirAceptacion({
      ...{ operador, turno: this.salida.exigirTurno(dinero.turno), documentoId: venta.id, salidas: dinero.salidas },
      autorizacionId: solicitud.autorizacionDeDevolucionId ?? null,
      autorizadorDeLaAnulacion: autorizadorId,
    });
  }

  private exigirDatos({ venta, dinero, solicitud }: AnulacionConDinero): void {
    const directa = venta.claseDeCaja === 'directa';
    const devueltos = directa ? dinero.pagos : pagosPorDevolver(dinero.pagos);
    const { referencia, recibio } = datosAnotados(solicitud);
    if (devueltos.some((pago) => !pago.esEfectivo) && !referencia) {
      throw new DatosDeDevolucionIncompletos('Anote la referencia de la devolución que no es en efectivo.');
    }
    if (directa && devueltos.length > 0 && !recibio) {
      throw new DatosDeDevolucionIncompletos('Anote quién recibió el dinero de vuelta.');
    }
  }

  /** Ya anulada la venta: el efectivo debe alcanzar y la devolución queda como movimiento de hoy. */
  async sacar({ dinero, solicitud }: AnulacionConDinero, { motivo, hoy, aceptacionId }: Devuelta) {
    const { turno, salidas } = dinero;
    if (!turno) return;
    await this.salida.exigirEfectivo(turno, salidas);
    const { referencia } = datosAnotados(solicitud);
    const efectivo = new Set(dinero.pagos.filter((pago) => pago.esEfectivo).map((pago) => pago.medioId));
    await this.salida.registrar({
      ...{ turno, motivo, fecha: hoy, aceptacionId },
      salidas: salidas.map((s) => ({ ...s, referencia: efectivo.has(s.medioId) ? null : referencia })),
    });
  }
}
