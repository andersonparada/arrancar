import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DependenciasDeAnularRecibo } from '../../apoyo/recibos/dependencias-de-anular-recibo.js';
import { DineroDelRecibo } from '../../apoyo/recibos/dinero-del-recibo.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';

export interface DatosParaAnularReciboDto {
  cajaId: string;
  /** Lo que suman los recibos vigentes del pago; es el monto que se autoriza. */
  monto: string;
  /** El turno del pago ya se cerró: el dinero sale por otro turno de la misma caja. */
  turnoCerrado: boolean;
  /** El turno abierto de la caja, si lo hay. */
  turnoAbiertoId: string | null;
  /** Por qué no se anula desde el recibo; nulo si se puede. */
  impedimento: 'de_una_venta' | 'ya_anulado' | 'sin_caja' | null;
}

type Dependencias = DependenciasDeAnularRecibo & {
  turnoAbierto: (cajaId: string) => Promise<string | null>;
};

/** Lo que la pantalla necesita saber antes de anular un recibo, para no adivinarlo. */
export class ObtenerDatosParaAnularRecibo extends CasoDeUsoConFuncion<string, DatosParaAnularReciboDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(_operador: Operador, cobroId: string): Promise<DatosParaAnularReciboDto> {
    const grupo = await this.dependencias.anulacion.delPago(cobroId);
    if (grupo.length === 0) throw new RecursoNoEncontrado('El recibo');
    const vigentes = grupo.filter((recibo) => recibo.estado === 'vigente');
    const monto = deCentavos(vigentes.reduce((suma, recibo) => suma + recibo.montoCentavos, 0));
    const impedimento = impedimentoDe(grupo);
    if (impedimento) return { cajaId: '', monto, turnoCerrado: false, turnoAbiertoId: null, impedimento };
    const dinero = await new DineroDelRecibo(this.dependencias).delPago(vigentes);
    const turnoAbiertoId = await this.dependencias.turnoAbierto(dinero.cajaId);
    return { cajaId: dinero.cajaId, monto, turnoCerrado: dinero.delPasado, turnoAbiertoId, impedimento };
  }
}

function impedimentoDe(
  grupo: readonly { pagoDeVentaId: string | null; estado: string; movimientoDeCajaId: string | null }[],
): DatosParaAnularReciboDto['impedimento'] {
  if (grupo.some((recibo) => recibo.pagoDeVentaId)) return 'de_una_venta';
  const vigentes = grupo.filter((recibo) => recibo.estado === 'vigente');
  if (vigentes.length === 0) return 'ya_anulado';
  return vigentes.some((recibo) => !recibo.movimientoDeCajaId) ? 'sin_caja' : null;
}
