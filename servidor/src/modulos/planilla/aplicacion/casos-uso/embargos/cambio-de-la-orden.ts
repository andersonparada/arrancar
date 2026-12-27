import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CambioDeLaOrdenInvalido } from '../../../dominio/embargos/errores-de-embargo.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { proyectarDescuento, type DescuentoDto, type VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { ColumnasDeLaOrden, UbicacionDeOrden } from '../../puertos/puertos-de-embargos.js';
import { avisosDelEmbargo, cambiaLaRetencion, type AvisosDelEmbargo } from '../descuentos/avisos-del-embargo.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { ubicacionDeLaOrden, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { pedirLoQueNoHaceUnaSola } from './pedir-lo-que-no-hace-una-sola.js';
import { AVISO_POR_AUTORIZAR } from './solicitudes-de-embargo.js';

/** La orden que se va a cambiar, con el candado de la persona tomado. */
export interface OrdenPorCambiar {
  ubicacion: UbicacionDeOrden;
  antes: DescuentoDto;
}

interface Cambio extends OrdenPorCambiar {
  operador: Operador;
  vista: VistaDeDescuentos;
  anterior: ColumnasDeLaOrden;
  nuevo: ColumnasDeLaOrden;
  motivo: string;
  resolucionId?: string | null | undefined;
  documentoDeRespaldo?: string | undefined;
}

/** @throws CambioDeLaOrdenInvalido */
export function motivoDelCambio(texto: string): string {
  const motivo = motivoValido(texto);
  if (motivo === null) throw new CambioDeLaOrdenInvalido('Escriba el motivo (de 10 a 300 caracteres).');
  return motivo;
}

/** @throws RecursoNoEncontrado si no es un embargo, o CambioDeLaOrdenInvalido si está anulado. */
export async function ordenPorCambiar(
  { descuentos, consultas, reglas }: DependenciasDeEmbargos,
  descuentoId: string,
): Promise<OrdenPorCambiar> {
  const ubicacion = await ubicacionDeLaOrden(descuentos, descuentoId);
  await reglas.bloquear(descuentoId);
  const antes = await consultas.obtener(descuentoId);
  if (antes.estado === 'anulado') throw new CambioDeLaOrdenInvalido('La orden está anulada: ya no se cambia.');
  return { ubicacion, antes };
}

async function avisosTrasElCambio(
  { consultas, reloj }: DependenciasDeEmbargos,
  { operador, antes }: Cambio,
): Promise<AvisosDelEmbargo> {
  const orden = await consultas.obtener(antes.id);
  const revisarFiniquitos = cambiaLaRetencion(antes, orden);
  return avisosDelEmbargo(consultas, { orden, hoy: await reloj.hoy(operador), revisarFiniquitos });
}

/**
 * Escribe lo que hace una sola persona y deja solicitado lo demás (§43.6). En la auditoría queda como estaba, solo si
 * algo se escribió; la orden rellenada que ya tiene todo deja de estar por completar.
 * @throws SolicitudYaPendiente
 */
export async function cambiarLaOrden(dependencias: DependenciasDeEmbargos, cambio: Cambio) {
  const { solicitudes, reglas, ordenes, auditoria, consultas } = dependencias;
  const { antes, vista } = cambio;
  const { tipos, directas } = await pedirLoQueNoHaceUnaSola(solicitudes, cambio);
  const escribe = Object.keys(directas).length > 0;
  if (escribe) await reglas.aplicar(antes.id, directas);
  await ordenes.darPorCompletaSiYaEsta(antes.id);
  const { avisos, motivo } = await avisosTrasElCambio(dependencias, cambio);
  if (escribe) {
    const entrada = { recurso: RECURSO_DE_DESCUENTOS, registroId: antes.id, accion: 'corregir' as const };
    await auditoria.registrar({ ...entrada, anterior: antes, motivo: motivo ?? cambio.motivo });
  }
  const porAutorizar: AvisoDePago[] = tipos.length > 0 ? [AVISO_POR_AUTORIZAR] : [];
  const orden = proyectarDescuento(await consultas.obtener(antes.id), vista);
  return { ...orden, advertencias: [...porAutorizar, ...avisos] };
}
