import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ReaplicacionSobreElUmbral } from '../../../dominio/errores-de-pagos-con-lo-guardado.js';
import type { PagoConLineas } from '../../../dominio/pago-con-lineas.js';
import { EvaluadorDeBancarizacion } from '../efectivo/evaluador-de-bancarizacion.js';
import type { DependenciasDeCambiarPagos, LineaRevisada } from './dependencias-de-pagos.js';
import { retencionesAlReaplicar } from './retenciones-al-reaplicar.js';

type Dependencias = Pick<
  DependenciasDeCambiarPagos,
  'bloqueoDeBancarizacion' | 'bancarizacionDelLibro' | 'fiscal' | 'pagos' | 'umbral'
>;

interface PorReaplicar {
  pago: PagoConLineas;
  lineas: readonly LineaRevisada[];
  fechaDeInicio: string | null;
}

/**
 * Sin esto, un pago en efectivo hecho sobre una factura pequeña se pasaría a una que llega al umbral. Vale para todo
 * pago en efectivo, de un retiro o del dinero guardado.
 *
 * Reaplicar no entrega dinero: aunque lo pagado en el mes haya pasado el umbral por algo posterior, solo se rechaza si
 * sube lo pagado en efectivo a un documento de ese monto o más, o lo retenido (que suma al mes). En lo demás, lo que
 * diga el libro queda como aviso.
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

  /**
   * Los avisos de la reaplicación.
   * @throws ReaplicacionSobreElUmbral si los cargos nuevos suben lo pagado sobre el umbral y el pago no usó la excepción.
   */
  async exigir(operador: Operador, { pago, lineas, fechaDeInicio }: PorReaplicar): Promise<string[]> {
    if (pago.forma !== 'efectivo' || pago.motivoSinBancarizar) return [];
    // El pago ya está en lo pagado del mes: solo se suma lo que cambia lo retenido.
    const montoCentavos = await this.cambioDeLoRetenido(pago, lineas);
    const consulta = { proveedorId: pago.proveedorId, fecha: pago.fecha, fechaDeInicio, montoCentavos, lineas };
    const { resultado, mensaje } = await this.evaluador.consultar(operador, consulta);
    if (resultado === 'libre') return [];
    const texto = mensaje ?? '';
    if (resultado === 'bloquear' && (await this.sube(operador, pago, { lineas, montoCentavos }))) {
      throw new ReaplicacionSobreElUmbral(texto);
    }
    return [texto];
  }

  /** Si sube lo retenido o lo pagado a un documento del umbral o más. */
  private async sube(
    operador: Operador,
    pago: PagoConLineas,
    { lineas, montoCentavos }: { lineas: readonly LineaRevisada[]; montoCentavos: number },
  ): Promise<boolean> {
    return montoCentavos > 0 || (await this.subeUnDocumentoDelUmbral(operador, pago, lineas));
  }

  private async subeUnDocumentoDelUmbral(
    operador: Operador,
    pago: PagoConLineas,
    lineas: readonly LineaRevisada[],
  ): Promise<boolean> {
    const umbral = await this.dependencias.umbral.centavos(operador);
    const antes = new Map(pago.lineas.map(({ cargoId, montoCentavos }) => [cargoId, montoCentavos]));
    return lineas.some(
      ({ fila: { documento }, montoCentavos }) =>
        documento.totalCentavos >= umbral && montoCentavos > (antes.get(documento.id) ?? 0),
    );
  }

  private async cambioDeLoRetenido(pago: PagoConLineas, lineas: readonly LineaRevisada[]): Promise<number> {
    const nuevas = await retencionesAlReaplicar(this.dependencias.pagos, pago, lineas);
    const suma = (lista: readonly number[]) => lista.reduce((total, centavos) => total + centavos, 0);
    return suma(nuevas) - suma(pago.lineas.map(({ retencionDescontadaCentavos }) => retencionDescontadaCentavos));
  }
}
