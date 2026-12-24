import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DependenciasDeAnularRecibo } from '../../apoyo/recibos/dependencias-de-anular-recibo.js';
import { DineroDelRecibo, type DineroDelPago } from '../../apoyo/recibos/dinero-del-recibo.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

export interface DatosParaAnularReciboDto {
  cajaId: string;
  /** Lo que suman los recibos vigentes del pago; es el monto que se autoriza. */
  monto: string;
  /** El turno del pago ya se cerró: el dinero sale por otro turno de la misma caja. */
  turnoCerrado: boolean;
  /** El turno abierto de la caja, si lo hay. */
  turnoAbiertoId: string | null;
  /** Quien debe aceptar la salida del turno abierto, si no es quien anula. */
  responsable: { id: string; nombre: string } | null;
  /** Lo que sale de cada medio si el turno del pago ya se cerró. */
  salidas: { medioId: string; esEfectivo: boolean; monto: string }[];
  /** Por qué no se anula desde el recibo; nulo si se puede. */
  impedimento: 'de_una_venta' | 'ya_anulado' | 'cheque_rechazado' | 'sin_caja' | null;
}

type Dependencias = DependenciasDeAnularRecibo & {
  turnoAbierto: (cajaId: string) => Promise<string | null>;
  responsableDe: (turnoId: string) => Promise<{ id: string; nombre: string }>;
};

/** Lo que la pantalla necesita saber antes de anular un recibo, para no adivinarlo. */
export class ObtenerDatosParaAnularRecibo extends CasoDeUsoConFuncion<string, DatosParaAnularReciboDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(operador: Operador, cobroId: string): Promise<DatosParaAnularReciboDto> {
    const grupo = await this.dependencias.recibos.delPago(cobroId);
    if (grupo.length === 0) throw new RecursoNoEncontrado('El recibo');
    const vigentes = grupo.filter((recibo) => recibo.estado === 'vigente');
    const monto = deCentavos(vigentes.reduce((suma, recibo) => suma + recibo.montoCentavos, 0));
    const impedimento = impedimentoDe(grupo);
    const nada = { cajaId: '', monto, turnoCerrado: false, turnoAbiertoId: null, responsable: null, salidas: [] };
    if (impedimento) return { ...nada, impedimento };
    const dinero = await new DineroDelRecibo(this.dependencias).delPago(vigentes);
    const turnoAbiertoId = await this.dependencias.turnoAbierto(dinero.cajaId);
    return {
      ...{ cajaId: dinero.cajaId, monto, turnoCerrado: dinero.delPasado, turnoAbiertoId, impedimento },
      responsable: dinero.delPasado ? await this.otroResponsable(operador, turnoAbiertoId) : null,
      salidas: await this.salidasDe(dinero),
    };
  }

  private async otroResponsable(operador: Operador, turnoId: string | null) {
    if (!turnoId) return null;
    const responsable = await this.dependencias.responsableDe(turnoId);
    return responsable.id === operador.usuarioId ? null : responsable;
  }

  private async salidasDe({ movimientos }: DineroDelPago) {
    return unoPorUno(movimientos, async (movimiento) => {
      const { medioId, montoEnCentavos } = movimiento.instantanea();
      const medio = await this.dependencias.catalogo.medio(medioId);
      return { medioId, esEfectivo: medio?.clase === 'efectivo', monto: deCentavos(montoEnCentavos) };
    });
  }
}

function impedimentoDe(
  grupo: readonly { ventaId: string | null; estado: string; movimientoDeCajaId: string | null }[],
): DatosParaAnularReciboDto['impedimento'] {
  if (grupo.some((recibo) => recibo.ventaId)) return 'de_una_venta';
  const vigentes = grupo.filter((recibo) => recibo.estado === 'vigente');
  if (grupo.every((recibo) => recibo.estado === 'rechazado')) return 'cheque_rechazado';
  if (vigentes.length === 0) return 'ya_anulado';
  return vigentes.some((recibo) => !recibo.movimientoDeCajaId) ? 'sin_caja' : null;
}
