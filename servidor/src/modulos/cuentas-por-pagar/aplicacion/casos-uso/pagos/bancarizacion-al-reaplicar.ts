import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReaplicacionSobreElUmbral } from '../../../dominio/errores-de-pagos-con-lo-guardado.js';
import type { PagoConLineas } from '../../../dominio/pago-con-lineas.js';
import { EvaluadorDeBancarizacion } from '../efectivo/evaluador-de-bancarizacion.js';
import type { DependenciasDeCambiarPagos, LineaRevisada } from './dependencias-de-pagos.js';
import { retencionesAlReaplicar } from './retenciones-al-reaplicar.js';

type Dependencias = Pick<
  DependenciasDeCambiarPagos,
  'bloqueoDeBancarizacion' | 'bancarizacionDelLibro' | 'fiscal' | 'pagos'
>;

interface PorReaplicar {
  pago: PagoConLineas;
  lineas: readonly LineaRevisada[];
  fechaDeInicio: string | null;
}

/**
 * Sin esto, un pago en efectivo hecho sobre una factura pequeña se pasaría a una que llega al umbral. Vale para todo
 * pago en efectivo, de un retiro o del dinero guardado.
 */
export class BancarizacionAlReaplicar {
  private readonly evaluador: EvaluadorDeBancarizacion;

  constructor(private readonly dependencias: Dependencias) {
    this.evaluador = new EvaluadorDeBancarizacion(dependencias);
  }

  /** El turno del proveedor: después del pago y antes de las contraseñas, como al pagar. */
  async bloquear(pago: PagoConLineas): Promise<void> {
    if (pago.forma === 'efectivo') await this.dependencias.bloqueoDeBancarizacion.bloquear([pago.proveedorId]);
  }

  /** @throws ReaplicacionSobreElUmbral si los cargos nuevos lo piden y el pago no usó la excepción. */
  async exigir(operador: Operador, { pago, lineas, fechaDeInicio }: PorReaplicar): Promise<void> {
    if (pago.forma !== 'efectivo' || pago.motivoSinBancarizar) return;
    // El pago ya está en lo pagado del mes: solo se suma lo que cambia lo retenido.
    const montoCentavos = await this.cambioDeLoRetenido(pago, lineas);
    const consulta = { proveedorId: pago.proveedorId, fecha: pago.fecha, fechaDeInicio, montoCentavos, lineas };
    const { resultado, mensaje } = await this.evaluador.consultar(operador, consulta);
    if (resultado === 'bloquear') throw new ReaplicacionSobreElUmbral(mensaje ?? '');
  }

  private async cambioDeLoRetenido(pago: PagoConLineas, lineas: readonly LineaRevisada[]): Promise<number> {
    const nuevas = await retencionesAlReaplicar(this.dependencias.pagos, pago, lineas);
    const suma = (lista: readonly number[]) => lista.reduce((total, centavos) => total + centavos, 0);
    return suma(nuevas) - suma(pago.lineas.map(({ retencionDescontadaCentavos }) => retencionDescontadaCentavos));
  }
}
