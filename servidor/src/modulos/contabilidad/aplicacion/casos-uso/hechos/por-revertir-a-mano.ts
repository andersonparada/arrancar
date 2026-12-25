import { CODIGO_SIN_REGLA } from '../../../dominio/hechos/errores-de-hechos.js';
import type { ContextoDeReglas, OrigenDePartida } from '../../../dominio/hechos/plan-de-hecho.js';
import { RECURSO_DE_COBROS } from '../../../dominio/hechos/reglas/cobros.js';
import {
  RECURSO_DE_AJUSTES,
  RECURSO_DE_DEPOSITOS,
  RECURSO_DE_SALIDAS,
} from '../../../dominio/hechos/reglas/dinero-guardado.js';
import { RECURSO_DE_DOCUMENTOS_DE_VENTA } from '../../../dominio/hechos/reglas/ventas-del-libro.js';
import { RECURSO_DE_VENTAS } from '../../../dominio/hechos/reglas/ventas-dinero.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Generado } from './generador-de-hecho.js';

/** Los eventos que son el alta de cada origen de Ventas y cobros y del Libro de ventas. */
const ALTAS: Record<string, readonly string[]> = {
  [RECURSO_DE_VENTAS]: ['cuentas-por-cobrar.venta_registrada', 'cuentas-por-cobrar.venta_entregada'],
  [RECURSO_DE_COBROS]: ['cuentas-por-cobrar.cobro_registrado'],
  [RECURSO_DE_DOCUMENTOS_DE_VENTA]: ['libro-de-ventas.documento_registrado'],
  [RECURSO_DE_DEPOSITOS]: ['cuentas-por-cobrar.deposito_de_efectivo_registrado'],
  [RECURSO_DE_SALIDAS]: ['cuentas-por-cobrar.salida_de_valores_registrada'],
  [RECURSO_DE_AJUSTES]: ['cuentas-por-cobrar.ajuste_de_conteo_registrado'],
};

const DETALLE =
  'Lo que se anuló no se registró solo. Si hizo una partida a mano, revérsela; después márquelo como resuelto ' +
  '(y también el registro original, si sigue pendiente).';

/**
 * Anular algo cuya alta no tiene regla, o se marcó resuelta a mano, no puede quedar en silencio: la partida que haya
 * hecho el contador sigue en el mayor. No se reversa sola.
 *
 * @returns cómo queda el hecho de la anulación, o `null` si el alta sí se contabiliza sola.
 */
export async function porRevertirAMano(
  { pendientes, catalogo }: Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>,
  { modulo, documentoId }: OrigenDePartida,
  contexto: ContextoDeReglas,
): Promise<Generado | null> {
  const nombres = ALTAS[modulo];
  if (!nombres) return null;
  const altas = await pendientes.deDocumento(nombres, documentoId);
  // La resuelta a mano cuenta aunque con la configuración de hoy el alta ya se contabilice sola.
  const aMano = altas.some(
    ({ evento, estado, resueltoAMano }) =>
      resueltoAMano ||
      (estado !== 'anterior_al_inicio' && catalogo.de(evento.nombre)?.planear(evento, contexto).tipo === 'sin_regla'),
  );
  return aMano ? { estado: 'con_error', errorCodigo: CODIGO_SIN_REGLA, detalle: DETALLE, reprocesar: [] } : null;
}
