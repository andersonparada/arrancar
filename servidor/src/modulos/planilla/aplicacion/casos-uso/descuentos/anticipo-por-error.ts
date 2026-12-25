import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DineroDeLaCaja } from '../../../dominio/datos-de-descuento.js';
import {
  AnticipoCorrectoInvalido,
  DatosDeLaCajaNoAplican,
  DineroDeLaCajaObligatorio,
} from '../../../dominio/errores-de-anulacion-por-error.js';
import { AnticiposSinPermiso } from '../../../dominio/errores-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ConstanciaDeEntrega } from '../../../dominio/pagos/datos-de-pago.js';
import type { DescuentoDto, SolicitudDeAnticipo, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos, InicioContable } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenesABancos } from '../../puertos/puertos-de-pagos.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import {
  AVISO_DE_EFECTIVO_EN_CAJA,
  AVISO_DE_EFECTIVO_EN_LO_GUARDADO,
  AVISO_SI_EL_EFECTIVO_NO_ESTA,
  AVISO_SI_NO_ESTA_EN_LO_GUARDADO,
  avisosDelDinero,
  diferenciaEnCaja,
  exigirEntregaNoPosteriorAlRegistro,
  fechaDeLaEntrega,
} from './correccion-del-anticipo.js';
import { exigirPeriodoAbierto } from '../pagos/dependencias-de-pagos.js';
import { NoEsErrorDeRegistro } from './errores-de-anticipos.js';
import { publicarAnticipoAnulado, type DependenciasDeEventosDeAnticipos } from './eventos-de-anticipos.js';

export const RESPUESTAS_SOBRE_LA_CAJA = ['no_salio', 'a_otra_persona', 'lo_devolvio', 'no_se_cobrara'] as const;
export type RespuestaSobreLaCaja = (typeof RESPUESTAS_SOBRE_LA_CAJA)[number];

/** El anticipo que sí se entregó, cuando el dinero salió a otra persona. */
export interface AnticipoCorrecto {
  trabajadorId: string;
  monto: string;
  pagador: string;
  constancia: ConstanciaDeEntrega;
  /** La de la entrega real; si falta, la del anticipo que se anula. */
  fecha?: string | null | undefined;
  cuota?: string | null | undefined;
  autorizacionEscrita?: boolean | undefined;
}

/** Lo que dice quien anula un anticipo registrado por error. */
export interface RespuestaDeLaCaja {
  dineroDeLaCaja?: RespuestaSobreLaCaja | undefined;
  correcto?: AnticipoCorrecto | undefined;
}

export type DependenciasDeAnticipoPorError = DependenciasDeEventosDeAnticipos & {
  consultas: Pick<ConsultasDeDescuentos, 'publicoSuSalida'>;
  bancos: Pick<OrdenesABancos, 'estaActivo'>;
  dineroGuardado: Pick<DineroGuardadoDeVentas, 'salioDeAhi'>;
  reloj: Reloj;
  periodos: PeriodosContables;
  inicioContable: InicioContable;
  /** Registra y entrega el anticipo correcto dentro de la transacción en curso. */
  entregarAnticipo(
    operador: Operador,
    datos: {
      solicitud: SolicitudDeAnticipo;
      vista: VistaDeDescuentos;
      salioDeLaCajaGeneral: boolean;
      corrigeDescuentoId: string;
    },
  ): Promise<{ descuento: { id: string }; advertencias: AvisoDePago[] }>;
};

/**
 * Solo al anticipo que sacó efectivo se le pregunta por la caja; la deuda con el patrono no sacó, y el cargado como saldo
 * inicial no publicó salida, así que tampoco publica reversa.
 */
export const preguntaPorLaCaja = (antes: DescuentoDto): boolean =>
  antes.clase === 'anticipo' && !antes.fechaDeEntregaAnterior;

/** En lo que no se pregunta por la caja, lo que se haya escrito no se descarta en silencio. @throws DatosDeLaCajaNoAplican */
export function exigirSinRespuestaDeLaCaja({ dineroDeLaCaja, correcto }: RespuestaDeLaCaja): void {
  if (dineroDeLaCaja !== undefined || correcto !== undefined) throw new DatosDeLaCajaNoAplican();
}

/** @throws DineroDeLaCajaObligatorio o NoEsErrorDeRegistro si el dinero sí se movió a la persona. */
export function respuestaQueAnula({ dineroDeLaCaja }: RespuestaDeLaCaja): DineroDeLaCaja {
  if (dineroDeLaCaja === undefined) throw new DineroDeLaCajaObligatorio();
  if (dineroDeLaCaja === 'lo_devolvio') throw new NoEsErrorDeRegistro('registre_un_abono');
  if (dineroDeLaCaja === 'no_se_cobrara') throw new NoEsErrorDeRegistro('condone_el_anticipo');
  return dineroDeLaCaja;
}

interface Anulacion {
  operador: Operador;
  antes: DescuentoDto;
  vista: VistaDeDescuentos;
  respuesta: RespuestaDeLaCaja;
}

const SIN_CORRECTO = { id: null, advertencias: [] as AvisoDePago[], diferencia: 0 };

/**
 * ¿La salida del original fue de la caja general de planilla? Efectivo sin banco, o un registro antiguo sin forma de pago
 * que sí publicó su salida.
 */
const salioDeLaCajaGeneral = async (
  { consultas }: DependenciasDeAnticipoPorError,
  { id, formaDePago }: DescuentoDto,
): Promise<boolean> =>
  formaDePago === 'efectivo_sin_banco' || (formaDePago === null && (await consultas.publicoSuSalida(id)));

/** El anticipo correcto y lo que vuelve a la caja; sin anticipo correcto (no salió), nada. */
async function anticipoCorrecto(
  dependencias: DependenciasDeAnticipoPorError,
  datos: Anulacion & { deLaCaja: boolean },
) {
  const { operador, antes, vista, respuesta, deLaCaja } = datos;
  if (respuesta.dineroDeLaCaja !== 'a_otra_persona') {
    if (respuesta.correcto === undefined) return SIN_CORRECTO;
    throw new AnticipoCorrectoInvalido('Solo se registra otro anticipo cuando el dinero salió a otra persona.');
  }
  if (!vista.pagarAnticipos) throw new AnticiposSinPermiso();
  const { correcto } = respuesta;
  if (!correcto) throw new AnticipoCorrectoInvalido('Escriba los datos del anticipo que sí se entregó.');
  if (correcto.trabajadorId === antes.trabajadorId) {
    throw new AnticipoCorrectoInvalido('El anticipo correcto es de otra persona.');
  }
  const diferencia = diferenciaEnCaja(antes, correcto.monto, vista);
  const fecha = correcto.fecha ?? fechaDeLaEntrega(antes);
  exigirEntregaNoPosteriorAlRegistro(antes, fecha);
  const solicitud = { ...correcto, fecha, forma: 'efectivo_sin_banco' as const };
  const pedido = { solicitud, vista, salioDeLaCajaGeneral: deLaCaja, corrigeDescuentoId: antes.id };
  const { descuento, advertencias } = await dependencias.entregarAnticipo(operador, pedido);
  return { id: descuento.id, advertencias, diferencia };
}

async function avisoDeEjercicioCerrado(dependencias: DependenciasDeAnticipoPorError, datos: Anulacion) {
  const estado = await dependencias.periodos.estadoDe(datos.operador, fechaDeLaEntrega(datos.antes));
  if (estado.abierta || !estado.definitiva) return [];
  const detalle = 'El mes del anticipo ya no se reabre: que lo revise su contador';
  return [{ codigo: 'original_de_ejercicio_cerrado', detalle }];
}

async function avisosDeLaAnulacion(
  dependencias: DependenciasDeAnticipoPorError,
  { operador, antes, vista, ...datos }: Anulacion & { diferencia: number; delDineroGuardado: boolean },
) {
  const nombre = (await dependencias.consultas.nombreDelTrabajador(antes.trabajadorId)) ?? '';
  const inicio = await dependencias.inicioContable.fecha(operador);
  const { diferencia, delDineroGuardado } = datos;
  return avisosDelDinero({ antes, vista, diferencia, delDineroGuardado, nombre, inicio });
}

/** A dónde volvió el efectivo dice qué hacer con él; sin Bancos no hay nada que depositar. */
async function avisoDeDeposito(
  { bancos }: DependenciasDeAnticipoPorError,
  { operador, delDineroGuardado }: Anulacion & { delDineroGuardado: boolean },
): Promise<AvisoDePago[]> {
  if (!(await bancos.estaActivo(operador))) return [];
  return [delDineroGuardado ? AVISO_DE_EFECTIVO_EN_LO_GUARDADO : AVISO_DE_EFECTIVO_EN_CAJA];
}

/** Con efectivo de la caja que vuelve (no salió, o el correcto es menor), qué hacer con él. */
async function avisoDeEfectivo(
  dependencias: DependenciasDeAnticipoPorError,
  datos: Anulacion & { diferencia: number; deLaCaja: boolean; delDineroGuardado: boolean },
): Promise<AvisoDePago[]> {
  const noSalio = datos.respuesta.dineroDeLaCaja === 'no_salio';
  if (!datos.deLaCaja || (!noSalio && datos.diferencia <= 0)) return [];
  const deposito = await avisoDeDeposito(dependencias, datos);
  const siNoEsta = datos.delDineroGuardado ? AVISO_SI_NO_ESTA_EN_LO_GUARDADO : AVISO_SI_EL_EFECTIVO_NO_ESTA;
  return [...deposito, ...(noSalio ? [siNoEsta] : [])];
}

/** Sin monto no hay partida que reversar. */
async function informarLaReversa(
  dependencias: DependenciasDeAnticipoPorError,
  datos: Pick<Anulacion, 'operador' | 'antes'> & {
    hoy: string;
    dineroDeLaCaja: DineroDeLaCaja;
    correctoId: string | null | undefined;
  },
): Promise<void> {
  const { operador, antes, hoy, dineroDeLaCaja, correctoId } = datos;
  if (aCentavos(antes.montoTotal ?? '0') <= 0) return;
  const anulacion = {
    fechaDeAnulacion: hoy,
    anulacionEnBancos: null,
    tipo: 'reversion' as const,
    saldoCondonadoCentavos: 0,
    dineroDeLaCaja,
    ...(correctoId && { corregidoEnDescuentoId: correctoId }),
  };
  await publicarAnticipoAnulado(dependencias, { operador, antes, anulacion });
}

/**
 * Anula la entrega de un anticipo registrado por error: crea primero el correcto (si salió a otra persona) e informa la
 * reversa (`planilla.anticipo_anulado`) con la fecha de hoy, en período abierto. Devuelve la marca que va en el anulado,
 * los avisos y lo que volvió a la caja en libros.
 */
export async function reversarAnticipoPorError(dependencias: DependenciasDeAnticipoPorError, datos: Anulacion) {
  const { operador, antes, respuesta } = datos;
  const dineroDeLaCaja = respuestaQueAnula(respuesta);
  const hoy = await dependencias.reloj.hoy(operador);
  await exigirPeriodoAbierto(dependencias.periodos, operador, hoy);
  const deLaCaja = await salioDeLaCajaGeneral(dependencias, antes);
  const correcto = await anticipoCorrecto(dependencias, { ...datos, deLaCaja });
  await informarLaReversa(dependencias, { operador, antes, hoy, dineroDeLaCaja, correctoId: correcto.id });
  const { id: corregidoEnDescuentoId, diferencia } = correcto;
  const delDineroGuardado =
    deLaCaja && (await dependencias.dineroGuardado.salioDeAhi(operador, { anticipoDePlanillaId: antes.id }));
  const conDinero = { ...datos, diferencia, delDineroGuardado };
  const advertencias = [
    ...correcto.advertencias,
    ...(await avisosDeLaAnulacion(dependencias, conDinero)),
    ...(await avisoDeEfectivo(dependencias, { ...conDinero, deLaCaja })),
    ...(await avisoDeEjercicioCerrado(dependencias, datos)),
  ];
  const marca = { dineroDeLaCaja, corregidoEnDescuentoId };
  return { marca, advertencias, diferenciaEnCajaCentavos: diferencia };
}
