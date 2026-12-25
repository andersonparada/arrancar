import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoConAplicaciones } from '../../../dominio/documento-por-pagar.js';
import { exigirCargosEnQuetzales } from '../../../dominio/reglas-de-moneda-del-pago.js';
import { fechaMinimaDelPago } from '../../../dominio/registro-de-pago.js';
import { exigirFechaDelPagoEnEfectivo } from '../../../dominio/reparto-de-efectivo.js';
import type { PedidoEnCentavos } from '../pagos/comunes-del-registro.js';
import type { PeticionDeEfectivo } from '../pagos/peticion-de-pago.js';
import { RevisorDelPago } from '../pagos/revisor-del-pago.js';
import { BloqueoDelReparto } from './bloqueo-del-reparto.js';
import type { DependenciasDePagarConLoGuardado } from './dependencias-con-lo-guardado.js';
import { sinIndiceDelPago } from './errores-por-pago.js';
import { EvaluadorDeBancarizacion, type BancarizacionDelPago } from './evaluador-de-bancarizacion.js';
import type { PagoRevisado } from './peticion-de-efectivo.js';
import type { PedidoConLoGuardado } from './peticion-con-lo-guardado.js';

/** El pago revisado con todo bloqueado, listo para guardarse. */
export interface PagoConLoGuardadoListo {
  pago: PagoRevisado;
  cargos: Map<string, DocumentoConAplicaciones>;
  fecha: string;
  hoy: string;
  fechaDeInicio: string | null;
  bancarizacion: BancarizacionDelPago;
}

/**
 * Revisa los cargos, bloquea contraseñas y cargos, los revisa otra vez y resuelve la fecha (nunca futura ni anterior a la
 * emisión o a la fecha de inicio) y la bancarización. El último conteo, el mes cerrado y el saldo los revisa la salida.
 */
export class PreparadorConLoGuardado {
  private readonly revisor: RevisorDelPago;
  private readonly bloqueo: BloqueoDelReparto;
  private readonly evaluador: EvaluadorDeBancarizacion;

  constructor(private readonly dependencias: DependenciasDePagarConLoGuardado) {
    this.revisor = new RevisorDelPago(dependencias);
    this.bloqueo = new BloqueoDelReparto(dependencias);
    this.evaluador = new EvaluadorDeBancarizacion(dependencias);
  }

  async preparar(
    operador: Operador,
    { pedido, pedidas }: { pedido: PedidoConLoGuardado; pedidas: PedidoEnCentavos },
  ): Promise<PagoConLoGuardadoListo> {
    const { cargaInicial, reloj } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    const cargos = await this.bloqueo.bloquear([await this.revisar(pedido, pedidas)]);
    const pago = await this.revisar(pedido, pedidas);
    const hoy = await reloj.hoy(operador);
    const fecha = pedido.fecha ?? hoy;
    this.exigirFecha(pago, { fecha, hoy, fechaDeInicio });
    const por = { pago, fecha, fechaDeInicio, puedeSinBancarizar: pedido.puedeSinBancarizar };
    const bancarizacion = await sinIndiceDelPago(() => this.evaluador.evaluar(operador, por));
    return { pago, cargos, fecha, hoy, fechaDeInicio, bancarizacion };
  }

  private async revisar(pedido: PedidoConLoGuardado, pedidas: PedidoEnCentavos): Promise<PagoRevisado> {
    const { puedeSacarDeLoGuardado: _, puedeSinBancarizar: __, claveDeIdempotencia: ___, ...datos } = pedido;
    const peticion: PeticionDeEfectivo = { forma: 'efectivo', retiroId: null, ...datos };
    const lineas = await this.revisor.revisar(pedido.proveedorId, pedidas.lineas);
    return { indice: 0, peticion, pedidas, lineas };
  }

  private exigirFecha(
    { lineas }: PagoRevisado,
    { fecha, hoy, fechaDeInicio }: { fecha: string; hoy: string; fechaDeInicio: string | null },
  ): void {
    exigirCargosEnQuetzales(
      'El pago en efectivo',
      lineas.map(({ fila }) => fila.documento.moneda),
    );
    const emisiones = lineas.map(({ fila }) => fila.documento.fechaEmision);
    exigirFechaDelPagoEnEfectivo(fecha, { minima: fechaMinimaDelPago({ emisiones, fechaDeInicio }), hoy });
  }
}
