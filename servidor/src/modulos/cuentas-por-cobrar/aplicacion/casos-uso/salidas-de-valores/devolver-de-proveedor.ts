import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DevolucionDeProveedor } from '../../../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import { MesCerradoParaDevolver, SalidaDelPagoNoCoincide } from '../../../dominio/salidas/errores-de-salidas.js';
import { anularLaSalida } from '../../apoyo/salidas-de-valores/anular-la-salida.js';
import type { DependenciasDeSalidas } from '../../apoyo/salidas-de-valores/dependencias-de-salidas.js';
import { motivoRotulado } from '../../apoyo/salidas-de-valores/motivo-rotulado.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * Cuentas por pagar anuló un pago hecho con el dinero guardado (CXC-DG-G): su salida se anula hoy y el dinero vuelve a
 * estar guardado. No pide permiso propio: basta el de anular el pago.
 */
export class DevolverDeProveedor extends CasoDeUsoConFuncion<DevolucionDeProveedor, { salidaId: string }> {
  readonly requisito = bajandoElDinero(segunLaOperacion('Anular una salida no pide ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidas) {
    super(dependencias.guardia);
  }

  /** @throws SalidaDelPagoNoCoincide, MesCerradoParaDevolver */
  protected async correr(operador: Operador, devolucion: DevolucionDeProveedor): Promise<{ salidaId: string }> {
    const { salidas, reloj, periodos } = this.dependencias;
    const salida = await salidas.bloquearVigenteDeProveedor(devolucion.pagoDeProveedorId);
    if (salida?.efectivoCentavos !== devolucion.montoCentavos) throw new SalidaDelPagoNoCoincide();
    const hoy = await reloj.hoy(operador);
    if (!(await periodos.estadoDe(operador, hoy)).abierta) throw new MesCerradoParaDevolver();
    const motivo = motivoRotulado('Anulado desde Cuentas por pagar', devolucion.motivo);
    await anularLaSalida(this.dependencias, operador, { salida, motivo });
    return { salidaId: salida.id };
  }
}
