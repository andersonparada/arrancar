import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import { avisosDelEmbargo, cambiaLaRetencion } from '../descuentos/avisos-del-embargo.js';
import type { AutorizacionDeEmbargo, ColumnasDeLaOrden } from '../../puertos/puertos-de-embargos.js';
import {
  descuentoBloqueado,
  descuentoExistente,
  RECURSO_DE_DESCUENTOS,
} from '../descuentos/dependencias-de-descuentos.js';
import { ajustarElCierre } from '../abonos/ajustar-el-cierre.js';
import { hayReintegroPorPagar } from '../descuentos/reintegro-pendiente.js';
import { cerrarSolicitudesDeLaOrdenAnulada } from './cerrar-solicitudes-al-anular.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Pedido = { operador: Operador; autorizacion: AutorizacionDeEmbargo; motivo: string };

/** Cómo queda la orden según lo pedido: con su resolución, por error de registro o anulada. */
async function cerrar(
  { consultas, reloj }: DependenciasDeEmbargos,
  { operador, autorizacion: { tipo, descuentoId, resolucionId }, motivo }: Pedido,
  { descuento, antes }: { descuento: DescuentoProgramado; antes: DescuentoDto },
) {
  if (tipo === 'terminar') return descuento.terminar(motivo, { causa: 'manual', abonoId: null, resolucionId });
  if (tipo === 'terminar_por_error') {
    return descuento.terminar(motivo, { causa: 'error_de_registro', abonoId: null });
  }
  if ((await consultas.tieneAplicaciones(descuentoId)) || hayReintegroPorPagar(antes)) {
    throw new AutorizacionDesactualizada();
  }
  descuento.anular(motivo, { fecha: await reloj.hoy(operador), usuarioId: operador.usuarioId });
}

/** Termina o anula la orden, como lo haría a mano quien lo pidió. */
async function cerrarLaOrden(dependencias: DependenciasDeEmbargos, { operador, autorizacion, motivo }: Pedido) {
  const { descuentos, consultas, auditoria } = dependencias;
  const { descuentoId, tipo } = autorizacion;
  const descuento = await descuentoBloqueado(descuentos, descuentoId);
  const antes = await consultas.obtener(descuentoId);
  if (antes.estado !== 'vigente') throw new AutorizacionDesactualizada();
  await cerrar(dependencias, { operador, autorizacion, motivo }, { descuento, antes });
  await descuentos.guardar(descuento);
  if (tipo === 'anular') await cerrarSolicitudesDeLaOrdenAnulada(dependencias, operador, antes);
  const accion = tipo === 'anular' ? ('anular' as const) : ('cerrar' as const);
  const anterior = tipo === 'terminar_por_error' ? { ...antes, porErrorDeRegistro: true } : antes;
  await auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: descuentoId,
    accion,
    anterior,
    motivo,
  });
}

/** Se corrige una orden vigente o la que una planilla cerró como cubierta. */
export async function admiteCorreccion(
  { descuentos }: Pick<DependenciasDeEmbargos, 'descuentos'>,
  { id, estado }: DescuentoDto,
): Promise<boolean> {
  if (estado !== 'terminado') return estado === 'vigente';
  return (await descuentoExistente(descuentos, id)).instantanea().cierre?.causa === 'planilla';
}

/**
 * La orden sigue como la vio quien pidió el cambio. Lo que pide y la clase solo se cambian en una vigente o cubierta;
 * las fechas, el alcance y la entrega, en toda orden que no esté anulada.
 */
async function sigueComoSePidio(
  dependencias: DependenciasDeEmbargos,
  { descuentoId, tipo, cambio }: AutorizacionDeEmbargo,
  antes: DescuentoDto,
): Promise<boolean> {
  const { reglas } = dependencias;
  if (antes.estado === 'anulado') return false;
  if (tipo === 'corregir_lo_que_pide' || tipo === 'corregir_clase') {
    if (!(await admiteCorreccion(dependencias, antes))) return false;
  }
  if (tipo === 'cambiar_entrega' && !(await sigueElMismoNombre(dependencias, antes, cambio!.nuevo))) return false;
  return reglas.siguenIguales(descuentoId, cambio!.anterior);
}

/** Con «al beneficiario», el nombre que autoriza es el que el tercero tiene hoy. */
async function sigueElMismoNombre(
  { ordenes }: DependenciasDeEmbargos,
  antes: DescuentoDto,
  nuevo: ColumnasDeLaOrden,
): Promise<boolean> {
  const entrega = nuevo.entrega_ordenada ?? antes.orden?.entregaOrdenada;
  if (entrega !== 'al_beneficiario' || !('receptor_ordenado' in nuevo)) return true;
  return nuevo.receptor_ordenado === (await ordenes.nombreDelBeneficiario(antes.id));
}

/**
 * El oficio pudo completarse mientras la recepción esperaba: no puede quedar con fecha posterior a la que se autoriza. La
 * transacción entera se deshace.
 */
async function exigirOficioNoPosterior(consultas: DependenciasDeEmbargos['consultas'], descuentoId: string) {
  const { fechaDeNotificacion, orden } = await consultas.obtener(descuentoId);
  if (orden?.oficioFecha && fechaDeNotificacion && orden.oficioFecha > fechaDeNotificacion) {
    throw new AutorizacionDesactualizada();
  }
}

/** Escribe los datos autorizados, si la orden sigue como la vio quien los pidió. */
async function corregirLaOrden(dependencias: DependenciasDeEmbargos, { operador, autorizacion, motivo }: Pedido) {
  const { reglas, consultas, auditoria, ordenes } = dependencias;
  const { descuentoId, cambio } = autorizacion;
  const antes = await consultas.obtener(descuentoId);
  if (!(await sigueComoSePidio(dependencias, autorizacion, antes))) throw new AutorizacionDesactualizada();
  await reglas.aplicar(descuentoId, cambio!.nuevo);
  await ordenes.darPorCompletaSiYaEsta(descuentoId);
  if (autorizacion.tipo === 'corregir_lo_que_pide') await ajustarElCierre(dependencias, antes);
  if ('fecha_de_notificacion' in cambio!.nuevo) await exigirOficioNoPosterior(consultas, descuentoId);
  await auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: descuentoId,
    accion: 'corregir',
    anterior: antes,
    motivo: (await marcaFrenteAlFiniquito(dependencias, operador, antes)) ?? motivo,
  });
}

/** Si lo autorizado cambia lo que se retiene ante un finiquito, la misma marca que deja la corrección directa. */
async function marcaFrenteAlFiniquito(
  { consultas, reloj }: DependenciasDeEmbargos,
  operador: Operador,
  antes: DescuentoDto,
): Promise<string | null> {
  const orden = await consultas.obtener(antes.id);
  const revisarFiniquitos = cambiaLaRetencion(antes, orden);
  return (await avisosDelEmbargo(consultas, { orden, hoy: await reloj.hoy(operador), revisarFiniquitos })).motivo;
}

/**
 * Lo que una solicitud recién autorizada cambia, en la misma transacción (§43.6). Confirmar una anulación ya hecha,
 * una fecha de alta o una devolución no escribe nada en la orden.
 * @throws AutorizacionDesactualizada
 */
export async function aplicarAutorizacion(dependencias: DependenciasDeEmbargos, pedido: Pedido): Promise<void> {
  const { tipo, cambio, dejaSinEfectoAId } = pedido.autorizacion;
  if (dejaSinEfectoAId) return dependencias.autorizaciones.dejarSinEfecto(dejaSinEfectoAId);
  if (!cambio) return;
  if (tipo === 'terminar' || tipo === 'anular' || tipo === 'terminar_por_error')
    return cerrarLaOrden(dependencias, pedido);
  return corregirLaOrden(dependencias, pedido);
}
