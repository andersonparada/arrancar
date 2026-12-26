import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MesDeSalidaCerrado } from '../../../dominio/salidas/errores-de-salidas.js';
import { SalidaDeValoresAnulada } from '../../../dominio/salidas/eventos-de-salidas.js';
import type { SalidaDeValores } from '../../../dominio/salidas/salida-de-valores.js';
import { datosDeSalidaDto } from '../../dto/salida-de-valores.dto.js';
import { RECURSO_DE_SALIDAS, type DependenciasDeSalidas } from './dependencias-de-salidas.js';

export interface SalidaPorAnular {
  salida: SalidaDeValores;
  motivo: string;
  /** Solo al corregir la fecha de un pago: la reversa lleva la fecha original. Sin ella, hoy. */
  fecha?: string;
}

/**
 * Anula (con fecha de hoy, si no se dice otra) una salida ya bloqueada y revisada: el dinero vuelve a estar guardado. Deja el rastro y publica
 * la anulación en la transacción en curso.
 * @throws MesDeSalidaCerrado
 */
export async function anularLaSalida(
  { salidas, auditoria, reloj, periodos, lecturas, publicadorEventos }: DependenciasDeSalidas,
  operador: Operador,
  { salida, motivo, fecha: pedida }: SalidaPorAnular,
): Promise<void> {
  const fecha = pedida ?? (await reloj.hoy(operador));
  if (!(await periodos.estadoDe(operador, fecha)).abierta) throw new MesDeSalidaCerrado();
  await auditoria.registrar({
    ...{ recurso: RECURSO_DE_SALIDAS, registroId: salida.id, accion: 'anular', motivo },
    anterior: datosDeSalidaDto(salida),
  });
  await salidas.marcarAnulada(salida.id, { fecha, anuladoPor: operador.usuarioId, motivo });
  const conceptoNombre = (await lecturas.buscar(salida.id))!.conceptoNombre;
  const informada = { empresaId: operador.empresaId, salida, conceptoNombre };
  await publicadorEventos.publicar([new SalidaDeValoresAnulada(informada, fecha)]);
}
