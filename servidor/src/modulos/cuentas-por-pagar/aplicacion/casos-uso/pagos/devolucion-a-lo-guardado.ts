import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AnulacionDeLoGuardadoEsHoy,
  AnulacionSinDineroGuardado,
} from '../../../dominio/errores-de-pagos-con-lo-guardado.js';
import type { PagoConLineas } from '../../../dominio/pago-con-lineas.js';
import type { DependenciasDeCambiarPagos } from './dependencias-de-pagos.js';

type Dependencias = Pick<DependenciasDeCambiarPagos, 'dineroGuardado' | 'reloj'>;

/** Anular un pago hecho con el dinero guardado lo devuelve el mismo día (CXC-DG-G, §30 regla 6). */
export class DevolucionALoGuardado {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Se revisa antes de cambiar nada.
   * @throws AnulacionSinDineroGuardado, AnulacionDeLoGuardadoEsHoy
   */
  async exigirPosible(operador: Operador, pago: PagoConLineas, fecha: string | undefined): Promise<void> {
    if (!pago.delDineroGuardado) return;
    const { dineroGuardado, reloj } = this.dependencias;
    if (!(await dineroGuardado.estaDisponible(operador))) throw new AnulacionSinDineroGuardado();
    if (fecha && fecha !== (await reloj.hoy(operador))) throw new AnulacionDeLoGuardadoEsHoy();
  }

  async devolver(operador: Operador, pago: PagoConLineas, motivo: string): Promise<void> {
    if (!pago.delDineroGuardado) return;
    const devolucion = { pagoDeProveedorId: pago.id, montoCentavos: pago.montoCentavos, motivo };
    await this.dependencias.dineroGuardado.devolver(operador, devolucion);
  }
}
