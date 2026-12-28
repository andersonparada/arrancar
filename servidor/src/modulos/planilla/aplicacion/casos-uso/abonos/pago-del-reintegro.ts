import { ReintegroSinPermisoDePagar } from '../descuentos/errores-de-anticipos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  MENSAJE_DE_SEPARACION_DEL_REINTEGRO,
  ReintegroRequiereAprobacion,
  ReintegroSinAprobacionPendiente,
  ReintegroSinMedio,
} from '../../../dominio/abonos/errores-de-abono.js';
import type { FormaDeAbono } from '../../../dominio/abonos/datos-de-abono.js';
import { esEmbargo } from '../../../dominio/datos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { SolicitudDeReintegro } from '../../dto/reintegro.dto.js';
import type { MovimientoCreado } from '../../puertos/puertos-de-pagos.js';
import { losQueSeDevuelvenConElFiniquito } from '../descuentos/devolucion-con-el-finiquito.js';
import { sigueTrabajando } from '../descuentos/sigue-trabajando.js';
import type { DependenciasDeReintegros } from './dependencias-de-abonos.js';

export interface PagoDelReintegro {
  forma: FormaDeAbono;
  movimientoId: string | null;
  novedadId: string | null;
  /** Quien firmó de recibido el efectivo. */
  recibidoPor?: string;
  /** Lo que Bancos avisa sin bloquear. */
  avisos: string[];
  /** Quien lo registra también lo pagó (en el acto por Bancos o en efectivo): queda el aviso y la auditoría. */
  registraYPaga?: boolean;
}

export interface Pedido {
  antes: DescuentoDto;
  solicitud: SolicitudDeReintegro;
  reintegroId: string;
  montoCentavos: number;
  fecha: string;
  /** Tiene `planilla.descuentos.pagar_reintegros`: sin él solo puede dejarlo «por banco». */
  puedePagar?: boolean;
}

/**
 * Cómo sale el dinero del reintegro, según `planilla.descuentos.forma_de_reintegro`: con la siguiente planilla (una novedad
 * que no es salario) o por Bancos (nota de débito o cheque no negociable con el concepto `reintegro_a_trabajador`). Sin
 * Bancos activo, siempre con la planilla. Si Bancos aplica su aprobación al pago, no se paga al momento: quien registra
 * puede elegir devolverlo con la planilla, que ya tiene su propia segunda persona. Pagarlo en el acto es registrar y pagar:
 * con la separación de funciones en `bloquear` solo queda «por banco». Lo de un embargo a quien ya no trabaja aquí y no va
 * en un finiquito se le paga aparte: por Bancos o, sin Bancos, en efectivo (que no se bloquea: no hay «por pagar»).
 * @throws ReintegroSinMedio, ReintegroRequiereAprobacion o ReintegroSinAprobacionPendiente
 */
export async function pagarElReintegro(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  pedido: Pedido,
): Promise<PagoDelReintegro> {
  const { bancos, politicas } = dependencias;
  const conBancos = await bancos.estaActivo(operador);
  const { antes, solicitud } = pedido;
  const seFue = await seFueConLoDeSuEmbargo(dependencias, operador, antes);
  // A quien ya no trabaja aquí ni espera finiquito no le queda planilla: lo de su embargo se le paga.
  if (seFue && !(await vaConElFiniquito(dependencias, operador, antes.id))) {
    return conBancos ? porLosBancos(dependencias, operador, sinLaPlanilla(pedido)) : enEfectivo(pedido);
  }
  if (solicitud.forma === 'efectivo') throw new ReintegroSinMedio(SIN_EFECTIVO, { campo: 'forma' });
  if (conBancos && (await politicas.formaDeReintegro(operador)) === 'por_bancos') {
    return porLosBancos(dependencias, operador, pedido);
  }
  if (seFue) exigirQueNoHayaElegidoMedio(solicitud);
  return conLaPlanilla(dependencias, operador, pedido);
}

/** Un embargo de quien ya no trabaja aquí. */
async function seFueConLoDeSuEmbargo(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  { clase, trabajadorId }: DescuentoDto,
): Promise<boolean> {
  return esEmbargo(clase) && !(await sigueTrabajando(dependencias, operador, trabajadorId));
}

/** Quien pidió que saliera por el banco no recibe en silencio una novedad del finiquito. @throws ReintegroSinMedio */
function exigirQueNoHayaElegidoMedio({ forma, conLaPlanilla: pideLaPlanilla }: SolicitudDeReintegro): void {
  if (pideLaPlanilla || forma === undefined) return;
  throw new ReintegroSinMedio(
    'Esta persona ya no trabaja aquí y ese dinero va en su finiquito: regístrelo sin elegir forma de pago.',
    { campo: 'forma' },
  );
}

const SIN_EFECTIVO =
  'En efectivo solo se devuelve lo de un embargo a quien ya no trabaja aquí, sin Bancos y sin un finiquito pendiente ' +
  'que lo lleve.';

const sinLaPlanilla = (pedido: Pedido): Pedido => ({
  ...pedido,
  solicitud: { ...pedido.solicitud, conLaPlanilla: false },
});

function enEfectivo({ solicitud, puedePagar }: Pedido): PagoDelReintegro {
  if (puedePagar === false) {
    throw new ReintegroSinPermisoDePagar('No puede entregar reintegros en efectivo: pídaselo a quien pueda pagarlos.');
  }
  if (solicitud.forma !== undefined && solicitud.forma !== 'efectivo') {
    throw new ReintegroSinMedio('Sin Bancos, a quien ya no trabaja aquí se le entrega en efectivo.', {
      campo: 'forma',
    });
  }
  const recibidoPor = solicitud.recibidoPor?.trim() ?? '';
  if (recibidoPor.length < 3) {
    throw new ReintegroSinMedio('Escriba quién firma de recibido el efectivo.', { campo: 'recibidoPor' });
  }
  return { forma: 'efectivo', movimientoId: null, novedadId: null, recibidoPor, avisos: [], registraYPaga: true };
}

async function conLaPlanilla(
  { novedadesDeDescuentos }: DependenciasDeReintegros,
  operador: Operador,
  { antes, reintegroId, montoCentavos }: Pedido,
): Promise<PagoDelReintegro> {
  const [novedadId] = await novedadesDeDescuentos.agregar(operador, {
    descuento: antes,
    documentoId: reintegroId,
    montoCentavos,
    conceptos: ['reintegro_de_descuento'],
  });
  return { forma: 'en_planilla', movimientoId: null, novedadId: novedadId!, avisos: [] };
}

async function porLosBancos(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  pedido: Pedido,
): Promise<PagoDelReintegro> {
  const { forma, conLaPlanilla: pideLaPlanilla } = pedido.solicitud;
  // Donde se puede devolver con el finiquito, «con la planilla» se acepta siempre (§37.31, 4): lo controla su aprobación.
  if (pideLaPlanilla && (await vaConElFiniquito(dependencias, operador, pedido.antes.id))) {
    return conLaPlanilla(dependencias, operador, pedido);
  }
  exigirFormaDeBancos(forma);
  if (forma === 'por_banco') return { forma, movimientoId: null, novedadId: null, avisos: [] };
  if (pedido.puedePagar === false) throw new ReintegroSinPermisoDePagar();
  const orden = await ordenDelReintegro(dependencias, pedido);
  const tipo = forma === 'cheque' ? ('cheque' as const) : ('nota_de_debito' as const);
  const { beneficiario, montoCentavos, fecha } = orden;
  const pago = { tipo, beneficiario, montoCentavos, fecha };
  const { aplica } = await dependencias.bancos.evaluarAprobacion(operador, pago);
  if (pideLaPlanilla) {
    if (!aplica) throw new ReintegroSinAprobacionPendiente();
    return conLaPlanilla(dependencias, operador, pedido);
  }
  await exigirPagoEnElActo(dependencias, operador, aplica);
  const salida = await ordenarElPago(dependencias, operador, { pedido, forma });
  return { forma, movimientoId: salida.movimientoId, novedadId: null, avisos: salida.avisos, registraYPaga: true };
}

async function vaConElFiniquito(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  descuentoId: string,
): Promise<boolean> {
  return (await losQueSeDevuelvenConElFiniquito(dependencias, operador, [descuentoId])).has(descuentoId);
}

function exigirFormaDeBancos(
  forma: SolicitudDeReintegro['forma'],
): asserts forma is 'transferencia' | 'cheque' | 'por_banco' {
  if (forma === undefined) throw new ReintegroSinMedio('Elija transferencia o cheque.', { campo: 'forma' });
  if (forma === 'efectivo') throw new ReintegroSinMedio(SIN_EFECTIVO, { campo: 'forma' });
}

/** Si Bancos aplica su aprobación manda ella; si no, la separación de funciones de la empresa. */
async function exigirPagoEnElActo(
  { politicas }: DependenciasDeReintegros,
  operador: Operador,
  aplicaBancos: boolean,
): Promise<void> {
  if (aplicaBancos) throw new ReintegroRequiereAprobacion();
  if ((await politicas.separacionDeFunciones(operador)) === 'bloquear') {
    throw new ReintegroRequiereAprobacion(MENSAJE_DE_SEPARACION_DEL_REINTEGRO);
  }
}

/** La nota de débito o el cheque no negociable en Bancos. */
export async function ordenarElPago(
  dependencias: DependenciasDeReintegros,
  operador: Operador,
  { pedido, forma }: { pedido: Pedido; forma: 'transferencia' | 'cheque' },
): Promise<MovimientoCreado> {
  const orden = await ordenDelReintegro(dependencias, pedido);
  return forma === 'transferencia'
    ? transferir(dependencias, operador, { pedido, orden })
    : emitir(dependencias, operador, { pedido, orden });
}

async function ordenDelReintegro({ consultas }: DependenciasDeReintegros, pedido: Pedido) {
  const { antes, solicitud, reintegroId, montoCentavos, fecha } = pedido;
  const beneficiario = await consultas.nombreDelTrabajador(antes.trabajadorId);
  if (beneficiario === null) throw new RecursoNoEncontrado('El trabajador');
  return {
    documentoId: reintegroId,
    fecha,
    montoCentavos,
    beneficiario,
    conceptos: [{ claveDeSistema: 'reintegro_a_trabajador' as const, montoCentavos }],
    ...(solicitud.referencia ? { referencia: solicitud.referencia } : {}),
  };
}

type Orden = Awaited<ReturnType<typeof ordenDelReintegro>>;

async function transferir(
  { bancos }: DependenciasDeReintegros,
  operador: Operador,
  { pedido, orden }: { pedido: Pedido; orden: Orden },
): Promise<MovimientoCreado> {
  const { cuentaBancariaId } = pedido.solicitud;
  if (!cuentaBancariaId) {
    throw new ReintegroSinMedio('Elija la cuenta de la empresa de donde sale el reintegro.', {
      campo: 'cuentaBancariaId',
    });
  }
  return bancos.registrarNota(operador, { ...orden, tipo: 'debito', cuentaBancariaId });
}

async function emitir(
  { bancos }: DependenciasDeReintegros,
  operador: Operador,
  { pedido, orden }: { pedido: Pedido; orden: Orden },
): Promise<MovimientoCreado> {
  const { chequeraId, chequeId } = pedido.solicitud;
  if (!chequeraId) throw new ReintegroSinMedio('Elija la chequera del cheque.', { campo: 'chequeraId' });
  return bancos.emitirCheque(operador, {
    ...orden,
    chequeraId,
    ...(chequeId ? { chequeId } : {}),
    noNegociable: true,
  });
}
