import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { DineroMovidoPorCompra } from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import {
  avisoDeLaReversa,
  avisosDelDineroMovido,
  diaEscrito,
  SOBRANTE_QUE_PUDO_SER,
} from '../../../dominio/avisos-del-dinero-guardado.js';
import { decidirElEfectivo, type DecisionDelEfectivo } from '../../../dominio/efectivo-guardado.js';
import * as errores from '../../../dominio/errores-del-dinero-guardado.js';
import type { PagoDeDocumento, SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type { DineroGuardadoDeVentas, PermisosDelOperador } from '../../puertos/puertos-del-dinero-guardado.js';
import type { DatosDeLaEmpresaParaDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { ModulosDelPago } from '../../puertos/puertos-de-pagos.js';

const PERMISO_DE_SACAR = 'cuentas-por-cobrar.salidas-de-valores.crear';

export interface EfectivoPorPlanear {
  sentido: SentidoDelPago;
  datos: DatosDelPago;
  fecha: string;
}

export interface EfectivoPorMover {
  sentido: SentidoDelPago;
  documento: DocumentoPagable;
  fecha: string;
  montoCentavos: number;
  como: errores.ComoSeAnota;
  tipoDePersona: 'individual' | 'juridica' | null;
  /** El pago que se corrige: su salida no cuenta para el saldo. */
  reemplazaAPagoId?: string | undefined;
}

interface Dependencias {
  dinero: DineroGuardadoDeVentas;
  permisos: PermisosDelOperador;
  modulosDelPago: ModulosDelPago;
  empresa: Pick<DatosDeLaEmpresaParaDocumentos, 'fechaDeInicio'>;
}

const facturaDe = ({ serie, numero }: DocumentoPagable) => (serie ? `${serie}-${numero}` : numero);

const textosDe = (documento: DocumentoPagable, fecha: string) => ({
  entregadoA: documento.nombreEmisor.slice(0, 150),
  motivo: `Pago de la factura ${facturaDe(documento)}. Se pagó el ${diaEscrito(fecha)} de ${fecha.slice(0, 4)}.`,
});

/** Los rechazos de Ventas y cobros, dichos con las palabras de un pago. */
function traducido(error: unknown, pedido: EfectivoPorMover): unknown {
  if (!(error instanceof ErrorEsperado)) return error;
  if (error.codigo === 'efectivo_guardado_insuficiente') {
    return new errores.NoAlcanzaElDineroGuardado(pedido.como, pedido.tipoDePersona);
  }
  if (error.codigo === 'dinero_ya_anotado_como_sobrante') return new errores.DevolucionYaEnUnSobrante();
  return error.codigo === 'mes_de_salida_cerrado' ? new errores.MesDeHoyCerrado() : error;
}

/** LC-DP-9: lo que el efectivo de un pago hace con el dinero guardado, dentro de la transacción del pago. */
export class EfectivoDelPago {
  constructor(private readonly dependencias: Dependencias) {}

  /** Si la empresa (no la cuenta) lleva dinero guardado a esa fecha; `false` sin Ventas y cobros. */
  async lleva(operador: Operador, fecha: string): Promise<boolean> {
    return (await this.dependencias.dinero.estadoDe(operador, fecha))?.llevaDineroGuardado === true;
  }

  /** @throws FaltaDeDondeSalio, SinPermisoDeSacarElGuardado */
  async planear(operador: Operador, { sentido, datos, fecha }: EfectivoPorPlanear): Promise<DecisionDelEfectivo> {
    const { dinero, empresa, permisos } = this.dependencias;
    const estado = datos.forma === 'efectivo' ? await dinero.estadoDe(operador, fecha) : null;
    if (!estado) return { mueve: false, avisos: [] };
    const fechaDeInicio = await empresa.fechaDeInicio(operador);
    const origen = datos.origenDelEfectivo ?? null;
    const decision = decidirElEfectivo({ sentido, origen, fecha, fechaDeInicio, estado });
    if (decision.mueve && !(await permisos.tiene(operador, PERMISO_DE_SACAR))) {
      throw new errores.SinPermisoDeSacarElGuardado(sentido);
    }
    return decision;
  }

  /** Saca o mete el dinero del pago ya guardado. @returns los avisos. */
  async mover(operador: Operador, pagoDeCompraId: string, pedido: EfectivoPorMover): Promise<string[]> {
    const { sentido, fecha, montoCentavos } = pedido;
    const movido = await this.ordenar(operador, pagoDeCompraId, pedido).catch((error: unknown) => {
      throw traducido(error, pedido);
    });
    return avisosDelDineroMovido({ sentido, fecha, montoCentavos, movido });
  }

  /** La vista previa: rechaza lo que rechazaría la salida, sin escribir nada. */
  async revisar(operador: Operador, pedido: EfectivoPorMover, apartadoCentavos: number): Promise<void> {
    if (pedido.sentido !== 'pago') return;
    const { documento, fecha, montoCentavos } = pedido;
    const salida = { ...textosDe(documento, fecha), fecha, montoCentavos, apartadoCentavos };
    await this.dependencias.dinero.revisarSalida(operador, salida).catch((error: unknown) => {
      throw traducido(error, pedido);
    });
  }

  private ordenar(
    operador: Operador,
    pagoDeCompraId: string,
    { sentido, documento, fecha, montoCentavos, reemplazaAPagoId }: EfectivoPorMover,
  ): Promise<DineroMovidoPorCompra> {
    const { dinero } = this.dependencias;
    const comun = { pagoDeCompraId, fecha, montoCentavos };
    if (sentido === 'devolucion') {
      const motivo = `Devolución de la factura ${facturaDe(documento)}.`;
      return dinero.entrar(operador, { ...comun, motivo });
    }
    return dinero.sacar(operador, { ...comun, ...textosDe(documento, fecha), reemplazaAPagoId });
  }

  /**
   * Deshace la salida o la entrada que el sistema hizo por un pago que se quita. @returns los avisos.
   * @throws DineroGuardadoNoDisponible, DevolucionYaGastada, MesDeHoyCerrado
   */
  async deshacer(operador: Operador, pago: PagoDeDocumento, motivo: string): Promise<string[]> {
    const { dinero, modulosDelPago } = this.dependencias;
    if (!(await modulosDelPago.activos(operador)).ventas) throw new errores.DineroGuardadoNoDisponible();
    const pedido = { pagoDeCompraId: pago.id, motivo };
    const vuelve = avisoDeLaReversa(pago.sentido, pago.monto);
    if (pago.sentido === 'devolucion') {
      await dinero.anularEntrada(operador, pedido).catch(rechazoDeLaReversa);
      return [vuelve];
    }
    const { sobranteAjustado } = await dinero.devolver(operador, pedido).catch(rechazoDeLaReversa);
    return sobranteAjustado ? [vuelve, SOBRANTE_QUE_PUDO_SER] : [vuelve];
  }
}

function rechazoDeLaReversa(error: unknown): never {
  const codigo = error instanceof ErrorEsperado ? error.codigo : null;
  if (codigo === 'efectivo_guardado_insuficiente') throw new errores.DevolucionYaGastada();
  throw codigo === 'mes_de_salida_cerrado' ? new errores.MesDeHoyCerrado() : error;
}
