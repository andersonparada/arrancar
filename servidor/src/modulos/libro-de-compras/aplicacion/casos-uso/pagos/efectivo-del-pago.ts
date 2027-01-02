import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type {
  CausaDeFechaDeHoy,
  DineroMovidoPorCompra,
  ReversaDePagoDeCompra,
} from '../../../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import {
  avisoDeLaReversa,
  avisosDelDineroMovido,
  diaEscrito,
  SOBRANTE_QUE_PUDO_SER,
} from '../../../dominio/avisos-del-dinero-guardado.js';
import { cuentaElGuardado, decidirElEfectivo, type DecisionDelEfectivo } from '../../../dominio/efectivo-guardado.js';
import * as errores from '../../../dominio/errores-del-dinero-guardado.js';
import type { PagoDeDocumento, SentidoDelPago } from '../../../dominio/pago-de-documento.js';
import type { DatosDelPago } from '../../../dominio/solicitud-de-pago.js';
import type {
  DineroGuardadoDeVentas,
  InicioDeLaContabilidad,
  PermisosDelOperador,
} from '../../puertos/puertos-del-dinero-guardado.js';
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
  /** La reversa del pago que se corrige fue a hoy: este movimiento va igual. */
  causaDeHoy?: CausaDeFechaDeHoy | null | undefined;
}

export interface PreguntaDelGuardado {
  lleva: boolean;
  conCajas: boolean;
  antesDelPrimerConteo: boolean;
}

/** Lo que dejó deshacer el movimiento de un pago. */
export interface DineroDeshecho {
  avisos: string[];
  causaDeHoy: CausaDeFechaDeHoy | null;
}

export interface PagoPorDeshacer {
  pago: PagoDeDocumento;
  motivo: string;
  /** Al corregir: el día real del pago nuevo, si también moverá el dinero. */
  fechaDelReemplazo?: string | undefined;
}

export interface CorreccionPorPlanear {
  pago: PagoDeDocumento;
  datos: DatosDelPago;
  /** El día del pago nuevo, ya resuelto aunque los datos no lo digan. */
  fecha: string;
}

interface Dependencias {
  dinero: DineroGuardadoDeVentas;
  permisos: PermisosDelOperador;
  modulosDelPago: ModulosDelPago;
  empresa: Pick<DatosDeLaEmpresaParaDocumentos, 'fechaDeInicio'>;
  contabilidad: InicioDeLaContabilidad;
}

const facturaDe = ({ serie, numero }: DocumentoPagable) => (serie ? `${serie}-${numero}` : numero);

const fechaEscrita = (fecha: string) => `${diaEscrito(fecha)} de ${fecha.slice(0, 4)}`;

const textosDe = (documento: DocumentoPagable, fecha: string) => ({
  entregadoA: documento.nombreEmisor.slice(0, 150),
  motivo: `Pago de la factura ${facturaDe(documento)}. Se pagó el ${fechaEscrita(fecha)}.`,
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

  /** Lo que se pregunta del efectivo de ese día: lo anterior a los inicios no cuenta, igual que al guardar. */
  async paraPreguntar(operador: Operador, fecha: string): Promise<PreguntaDelGuardado> {
    const estado = await this.dependencias.dinero.estadoDe(operador, fecha);
    if (!estado) return { lleva: false, conCajas: false, antesDelPrimerConteo: false };
    const lleva = cuentaElGuardado({ fecha, estado, ...(await this.inicios(operador)) });
    return { lleva, conCajas: estado.conCajasDeTurno, antesDelPrimerConteo: estado.antesDelPrimerConteo };
  }

  private async inicios(operador: Operador) {
    const { empresa, contabilidad } = this.dependencias;
    const fechaDeInicio = await empresa.fechaDeInicio(operador);
    return { fechaDeInicio, fechaDeInicioContable: await contabilidad.fecha(operador) };
  }

  /** @throws FaltaDeDondeSalio, SinPermisoDeSacarElGuardado */
  async planear(operador: Operador, { sentido, datos, fecha }: EfectivoPorPlanear): Promise<DecisionDelEfectivo> {
    const { dinero, permisos } = this.dependencias;
    const estado = datos.forma === 'efectivo' ? await dinero.estadoDe(operador, fecha) : null;
    if (!estado) return { mueve: false, avisos: [] };
    const origen = datos.origenDelEfectivo ?? null;
    const decision = decidirElEfectivo({ sentido, origen, fecha, estado, ...(await this.inicios(operador)) });
    if (decision.mueve && !(await permisos.tiene(operador, PERMISO_DE_SACAR))) {
      throw new errores.SinPermisoDeSacarElGuardado(sentido);
    }
    return decision;
  }

  /**
   * Antes de publicar nada a Contabilidad: quien mueve el dinero guardado toma su candado primero y el de contabilizar
   * después, como las ventas y sus salidas; al revés, dos operaciones a la vez se traban.
   */
  async tomarTurno(operador: Operador): Promise<void> {
    const { dinero, modulosDelPago } = this.dependencias;
    if ((await modulosDelPago.activos(operador)).ventas) await dinero.tomarTurno(operador);
  }

  /** El día real del pago que reemplaza a otro, si los dos mueven el dinero guardado: sus fechas se deciden juntas. */
  async fechaDelReemplazo(
    operador: Operador,
    { pago, datos, fecha }: CorreccionPorPlanear,
  ): Promise<string | undefined> {
    if (!pago.conMovimientoGuardado) return undefined;
    return (await this.planear(operador, { sentido: pago.sentido, datos, fecha })).mueve ? fecha : undefined;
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
    { sentido, documento, fecha, montoCentavos, reemplazaAPagoId, causaDeHoy }: EfectivoPorMover,
  ): Promise<DineroMovidoPorCompra> {
    const { dinero } = this.dependencias;
    const comun = { pagoDeCompraId, fecha, montoCentavos, causaDeHoy };
    if (sentido === 'devolucion') {
      const motivo = `Devolución de la factura ${facturaDe(documento)}. Se devolvió el ${fechaEscrita(fecha)}.`;
      return dinero.entrar(operador, { ...comun, motivo });
    }
    return dinero.sacar(operador, { ...comun, ...textosDe(documento, fecha), reemplazaAPagoId });
  }

  /**
   * Deshace la salida o la entrada que el sistema hizo por un pago que se quita.
   * @throws DineroGuardadoNoDisponible, DevolucionYaGastada, MesDeHoyCerrado
   */
  async deshacer(operador: Operador, { pago, motivo, fechaDelReemplazo }: PagoPorDeshacer): Promise<DineroDeshecho> {
    const { modulosDelPago } = this.dependencias;
    if (!(await modulosDelPago.activos(operador)).ventas) throw new errores.DineroGuardadoNoDisponible();
    const pedido = { pagoDeCompraId: pago.id, motivo, fechaDelReemplazo };
    const { causaDeHoy, sobranteAjustado } = await this.reversar(operador, pago.sentido, pedido);
    const vuelve = avisoDeLaReversa(pago.sentido, pago.monto);
    return { causaDeHoy, avisos: sobranteAjustado ? [vuelve, SOBRANTE_QUE_PUDO_SER] : [vuelve] };
  }

  private reversar(operador: Operador, sentido: SentidoDelPago, pedido: ReversaDePagoDeCompra) {
    const { dinero } = this.dependencias;
    const orden = sentido === 'devolucion' ? dinero.anularEntrada : dinero.devolver;
    return orden.call(dinero, operador, pedido).catch(rechazoDeLaReversa);
  }
}

function rechazoDeLaReversa(error: unknown): never {
  const codigo = error instanceof ErrorEsperado ? error.codigo : null;
  if (codigo === 'efectivo_guardado_insuficiente') throw new errores.DevolucionYaGastada();
  throw codigo === 'mes_de_salida_cerrado' ? new errores.MesDeHoyCerrado() : error;
}
