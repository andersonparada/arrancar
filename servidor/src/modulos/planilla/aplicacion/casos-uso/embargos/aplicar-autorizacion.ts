import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AutorizacionDesactualizada } from '../../../dominio/embargos/errores-de-embargo.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import { avisosDelEmbargo, cambiaLaRetencion } from '../descuentos/avisos-del-embargo.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import { descuentoBloqueado, RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { hayReintegroPorPagar } from '../descuentos/reintegro-pendiente.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Pedido = { operador: Operador; autorizacion: AutorizacionDeEmbargo; motivo: string };

/** Termina o anula la orden, como lo haría a mano quien lo pidió. */
async function cerrarLaOrden(dependencias: DependenciasDeEmbargos, { operador, autorizacion, motivo }: Pedido) {
  const { descuentos, consultas, reloj, auditoria } = dependencias;
  const { descuentoId, tipo } = autorizacion;
  const descuento = await descuentoBloqueado(descuentos, descuentoId);
  const antes = await consultas.obtener(descuentoId);
  if (antes.estado !== 'vigente') throw new AutorizacionDesactualizada();
  if (tipo === 'terminar') {
    descuento.terminar(motivo, { causa: 'manual', abonoId: null });
  } else {
    if ((await consultas.tieneAplicaciones(descuentoId)) || hayReintegroPorPagar(antes)) {
      throw new AutorizacionDesactualizada();
    }
    descuento.anular(motivo, { fecha: await reloj.hoy(operador), usuarioId: operador.usuarioId });
  }
  await descuentos.guardar(descuento);
  const accion = tipo === 'terminar' ? ('cerrar' as const) : ('anular' as const);
  await auditoria.registrar({
    recurso: RECURSO_DE_DESCUENTOS,
    registroId: descuentoId,
    accion,
    anterior: antes,
    motivo,
  });
}

/** Escribe los datos autorizados, si la orden sigue como la vio quien los pidió. */
async function corregirLaOrden(dependencias: DependenciasDeEmbargos, { operador, autorizacion, motivo }: Pedido) {
  const { reglas, consultas, auditoria } = dependencias;
  const { descuentoId, tipo, cambio } = autorizacion;
  const antes = await consultas.obtener(descuentoId);
  const aplicada = tipo === 'corregir_lo_que_pide' && (await consultas.tieneAplicaciones(descuentoId));
  if (antes.estado !== 'vigente' || aplicada || !(await reglas.siguenIguales(descuentoId, cambio!.anterior))) {
    throw new AutorizacionDesactualizada();
  }
  await reglas.aplicar(descuentoId, cambio!.nuevo);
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
  if (tipo === 'terminar' || tipo === 'anular') return cerrarLaOrden(dependencias, pedido);
  return corregirLaOrden(dependencias, pedido);
}
