import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SalidaParaProveedor } from '../../../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import { contenidoDeLaSalida } from '../../../dominio/salidas/salida-de-valores.js';
import { exigirPermisoDeSacar } from '../../apoyo/salidas-de-valores/exigir-permiso-de-sacar.js';
import { motivoRotulado } from '../../apoyo/salidas-de-valores/motivo-rotulado.js';
import { registrarLaSalida } from '../../apoyo/salidas-de-valores/registrar-la-salida.js';
import { revisarLaSalida } from '../../apoyo/salidas-de-valores/revisar-la-salida.js';
import type { DependenciasDeSalidasDePlanilla } from '../../apoyo/salidas-de-valores/sacar-la-de-planilla.js';
import { bajandoElDinero, CasoDeUsoConFuncion, segunLaOperacion } from '../../guardia-de-funciones.js';

/**
 * Atiende la orden de Cuentas por pagar de pagar a un proveedor con el dinero guardado: corre dentro de la transacción
 * del pago, así que si no se puede sacar, tampoco queda el pago. La fecha se revisa con el motivo que escribió la
 * persona, sin rótulo: con una anterior a hoy es obligatorio.
 */
export class SacarParaProveedor extends CasoDeUsoConFuncion<SalidaParaProveedor, { salidaId: string }> {
  readonly requisito = bajandoElDinero(segunLaOperacion('El dinero sin caja existe sin ninguna función'));

  constructor(private readonly dependencias: DependenciasDeSalidasDePlanilla) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado, SalidaInvalida, DineroYaContado, MesDeSalidaCerrado, EfectivoGuardadoInsuficiente */
  protected async correr(operador: Operador, pedido: SalidaParaProveedor): Promise<{ salidaId: string }> {
    const { permisosDeUsuario, reloj } = this.dependencias;
    await exigirPermisoDeSacar(permisosDeUsuario, operador);
    const { pagoDeProveedorId, fecha, montoCentavos, entregadoA, motivo } = pedido;
    const contenido = contenidoDeLaSalida({
      ...{ destino: 'proveedor', efectivoCentavos: montoCentavos, entregadoA, pagoDeProveedorId },
      motivo: motivo ?? undefined,
    });
    await revisarLaSalida(this.dependencias, operador, { contenido, fecha, hoy: await reloj.hoy(operador) });
    const rotulado = contenido.motivo && motivoRotulado('Pago a proveedor', contenido.motivo);
    const { id } = await registrarLaSalida(this.dependencias, {
      ...{ empresaId: operador.empresaId, fecha, conceptoNombre: null },
      contenido: { ...contenido, motivo: rotulado },
      huella: { claveDeIdempotencia: null, hashDelContenido: null },
    });
    return { salidaId: id };
  }
}
