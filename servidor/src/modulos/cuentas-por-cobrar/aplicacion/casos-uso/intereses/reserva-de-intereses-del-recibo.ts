import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import { estanEncendidos, type DependenciasDeIntereses } from '../../apoyo/intereses/dependencias-de-intereses.js';
import { pendienteAlRecibo, reservaDe, SIN_RESERVA } from '../../apoyo/intereses/reserva-al-recibo.js';
import type { ReservaGuardada } from '../../puertos/puertos-de-intereses.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export type ReservaDeInteresesDto = ReservaGuardada;

/** Quien puede ver o emitir el recibo, en la oficina, en la caja o en el mostrador. */
const PERMISOS_DEL_RECIBO = ['cobros.ver', 'pagos.recibir', 'ventas.ver'].map((p) => `cuentas-por-cobrar.${p}`);

type DependenciasDeReserva = DependenciasDeIntereses & { permisosDeUsuario: PermisosDeUsuario };

/**
 * La reserva que lleva el recibo: la que se guardó al registrar el cobro. Los anteriores a guardarla se calculan a la
 * fecha del recibo, sin contar lo documentado o condonado después, y solo con la mora encendida.
 */
export class ReservaDeInteresesDelRecibo extends CasoDeUsoConFuncion<string, ReservaDeInteresesDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeReserva) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado si no puede ver ni emitir recibos. */
  protected async correr(operador: Operador, cobroId: string): Promise<ReservaDeInteresesDto> {
    await this.exigirQueVeaRecibos(operador);
    const { activaciones, intereses } = this.dependencias;
    const guardada = await intereses.reservaGuardada(cobroId);
    if (guardada) return guardada;
    if (!(await estanEncendidos(activaciones))) return SIN_RESERVA;
    const cobro = await intereses.cobro(cobroId);
    return cobro ? reservaDe(await pendienteAlRecibo(this.dependencias, cobro)) : SIN_RESERVA;
  }

  private async exigirQueVeaRecibos(operador: Operador): Promise<void> {
    for (const permiso of PERMISOS_DEL_RECIBO) {
      if (await operadorTienePermiso(this.dependencias.permisosDeUsuario, operador, permiso)) return;
    }
    throw new AccesoDenegado();
  }
}
