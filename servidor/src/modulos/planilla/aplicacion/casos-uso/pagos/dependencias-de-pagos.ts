import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PeriodosContables } from '../../../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { DineroEnPeriodoCerrado } from '../../../dominio/errores-de-planilla.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type { PagoDePlanilla, RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { RequiereBancos } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirFechaDePago } from '../../../dominio/pagos/reglas-de-pago.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type {
  ConsultasDePagos,
  CustodiosDeRetiros,
  TercerosDeLaCuenta,
  OrdenesABancos,
  PoliticasDePagos,
  RepositorioDePagos,
  RepositorioDeRetiros,
} from '../../puertos/puertos-de-pagos.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import type { RepositorioDePlanillas } from '../../puertos/puertos-de-planillas.js';
import type { PoliticasContables } from '../../puertos/puertos-de-provisiones.js';
import type {
  ConsultasDeDeclaraciones,
  PoliticasDeDeclaraciones,
  RepositorioDePagosDeIsr,
} from '../../puertos/puertos-de-declaraciones.js';
import type { InicioContable } from '../../puertos/puertos-de-descuentos.js';
import type { EmbargosDelFiniquito } from '../../puertos/puertos-de-descuentos-del-finiquito.js';

/** Lo que usan los casos de uso de pagos y retiros. */
export interface DependenciasDePagos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Pick<Correlativos, 'siguiente'>;
  planillas: RepositorioDePlanillas;
  pagos: RepositorioDePagos;
  retiros: RepositorioDeRetiros;
  consultas: ConsultasDePagos;
  bancos: OrdenesABancos;
  dineroGuardado: DineroGuardadoDeVentas;
  politicas: PoliticasDePagos;
  custodios: CustodiosDeRetiros;
  terceros: TercerosDeLaCuenta;
  periodos: PeriodosContables;
  eventos: PublicadorEventos;
  /** Con el detalle por trabajador, los eventos de pago llevan el tercero de cada recibo (PL-CT). */
  politicasContables: PoliticasContables;
  operaciones: RegistroDeOperaciones;
  embargosDelFiniquito: Pick<EmbargosDelFiniquito, 'recibosSinConsiderar'>;
  politicasDelIsr: Pick<PoliticasDeDeclaraciones, 'mesDeRetencionDelIsr'>;
  pagosDeIsr: Pick<RepositorioDePagosDeIsr, 'vigenteDelMes'>;
  inicioContable: InicioContable;
  /** Lo retenido de un mes, para compararlo con lo pagado a la SAT al corregir un pago. */
  isrDelMes: Pick<ConsultasDeDeclaraciones, 'isrRetenidoDelMes'>;
}

export const RECURSO_DE_PAGOS = 'planilla.pagos';
export const RECURSO_DE_RETIROS = 'planilla.retiros';
export const CLAVE_DE_PAGOS = 'planilla.pagos';
export const CLAVE_DE_RETIROS = 'planilla.retiros';

/** Pagar toca dinero de las personas: exige ver montos (§10.1). @throws MontosSinPermiso */
export function exigirMontosParaPagar(vista: VistaDeMontos): void {
  if (!vista.verMontos) throw new MontosSinPermiso('Para pagar planillas y retiros necesita el permiso de ver montos.');
}

/** Los pagos por banco necesitan Bancos activo. @throws RequiereBancos */
export async function exigirBancos(bancos: OrdenesABancos, operador: Operador): Promise<void> {
  if (!(await bancos.estaActivo(operador))) throw new RequiereBancos();
}

type ParaLaFecha = Pick<DependenciasDePagos, 'reloj' | 'periodos'>;

/** La fecha pedida (hoy si falta), real y no futura, y si su período contable admite cambios. */
async function fechaElegida(
  { reloj, periodos }: ParaLaFecha,
  operador: Operador,
  fecha: string | null | undefined,
): Promise<{ elegida: string; abierta: boolean }> {
  const hoy = await reloj.hoy(operador);
  const elegida = fecha ?? hoy;
  exigirFechaDePago(elegida, hoy);
  return { elegida, abierta: (await periodos.estadoDe(operador, elegida)).abierta };
}

/** La fecha del pago o del retiro (hoy si falta): real, no futura y en un período contable abierto. */
export async function fechaDeOperacion(
  dependencias: ParaLaFecha,
  operador: Operador,
  fecha: string | null | undefined,
): Promise<string> {
  const { elegida, abierta } = await fechaElegida(dependencias, operador, fecha);
  if (!abierta) throw new DineroEnPeriodoCerrado(elegida);
  return elegida;
}

/** La de un pago en efectivo, que además admite anotar hoy y dejar escrito el día en que se entregó. */
export async function fechaDeEntregaEnEfectivo(
  dependencias: ParaLaFecha,
  operador: Operador,
  fecha: string | null | undefined,
): Promise<string> {
  const { elegida, abierta } = await fechaElegida(dependencias, operador, fecha);
  if (!abierta) throw new DineroEnPeriodoCerrado(elegida, { conDiaDeEntrega: true });
  return elegida;
}

/** Pregunta a Contabilidad (si está activa) si la fecha admite cambios. @throws DineroEnPeriodoCerrado */
export async function exigirPeriodoAbierto(periodos: PeriodosContables, operador: Operador, fecha: string) {
  if (!(await periodos.estadoDe(operador, fecha)).abierta) throw new DineroEnPeriodoCerrado(fecha);
}

/** @throws RecursoNoEncontrado si no existe, es de otra empresa o el usuario no lo ve. */
export async function pagoParaModificar(pagos: RepositorioDePagos, id: string): Promise<PagoDePlanilla> {
  const pago = await pagos.bloquear(id);
  if (!pago) throw new RecursoNoEncontrado('El pago');
  return pago;
}

/** @throws RecursoNoEncontrado si no existe, es de otra empresa o el usuario no lo ve. */
export async function retiroParaModificar(retiros: RepositorioDeRetiros, id: string): Promise<RetiroDePlanilla> {
  const retiro = await retiros.bloquear(id);
  if (!retiro) throw new RecursoNoEncontrado('El retiro');
  return retiro;
}

/** El pedido de una operación que mueve dinero: con la misma clave, un reintento devuelve lo ya hecho (§11). */
export interface ClaveDeOperacion {
  operador: Operador;
  clave: string | undefined;
  operacion: string;
}

/**
 * Corre `accion` en una transacción y, si el pedido trae clave de idempotencia, una sola vez: un doble envío o un
 * reintento de red devuelve la respuesta guardada sin ordenar otra vez a Bancos.
 */
export function ejecutarUnaVezEnPagos<Resultado>(
  dependencias: Pick<DependenciasDePagos, 'unidadDeTrabajo' | 'operaciones'>,
  { operador, clave, operacion }: ClaveDeOperacion,
  accion: () => Promise<Resultado>,
): Promise<Resultado> {
  const identidad = { empresaId: operador.empresaId, usuarioId: operador.usuarioId, clave, operacion };
  return dependencias.unidadDeTrabajo.ejecutar(operador, () =>
    ejecutarUnaVez(dependencias.operaciones, identidad, accion),
  );
}
