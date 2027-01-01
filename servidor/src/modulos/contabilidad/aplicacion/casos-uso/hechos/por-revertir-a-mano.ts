import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { CODIGO_SIN_REGLA } from '../../../dominio/hechos/errores-de-hechos.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type OrigenDePartida,
} from '../../../dominio/hechos/plan-de-hecho.js';
import { RECURSO_DE_COBROS } from '../../../dominio/hechos/reglas/cobros.js';
import {
  laAsientaElContador,
  RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS,
} from '../../../dominio/hechos/reglas/cuentas-por-liquidar-liquidacion.js';
import {
  RECURSO_DE_AJUSTES,
  RECURSO_DE_DEPOSITOS,
  RECURSO_DE_ENTRADAS,
  RECURSO_DE_SALIDAS,
} from '../../../dominio/hechos/reglas/dinero-guardado.js';
import { RECURSO_DE_DOCUMENTOS_DE_VENTA } from '../../../dominio/hechos/reglas/ventas-del-libro.js';
import { RECURSO_DE_VENTAS } from '../../../dominio/hechos/reglas/ventas-dinero.js';
import { RECURSO_DE_VENTAS_POR_CERTIFICAR } from '../../../dominio/hechos/reglas/ventas-por-certificar.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Generado } from './generador-de-hecho.js';

/** Los eventos que son el alta de cada origen de Ventas y cobros y del Libro de ventas. */
const ALTAS: Record<string, readonly string[]> = {
  [RECURSO_DE_VENTAS]: ['cuentas-por-cobrar.venta_registrada', 'cuentas-por-cobrar.venta_entregada'],
  [RECURSO_DE_VENTAS_POR_CERTIFICAR]: [
    'cuentas-por-cobrar.venta_registrada',
    'cuentas-por-cobrar.venta_entregada',
    'cuentas-por-cobrar.venta_sin_factura_ajustada',
  ],
  [RECURSO_DE_COBROS]: ['cuentas-por-cobrar.cobro_registrado'],
  [RECURSO_DE_DOCUMENTOS_DE_VENTA]: ['libro-de-ventas.documento_registrado'],
  [RECURSO_DE_DEPOSITOS]: ['cuentas-por-cobrar.deposito_de_efectivo_registrado'],
  [RECURSO_DE_SALIDAS]: ['cuentas-por-cobrar.salida_de_valores_registrada'],
  [RECURSO_DE_ENTRADAS]: ['cuentas-por-cobrar.entrada_de_valores_registrada'],
  [RECURSO_DE_AJUSTES]: ['cuentas-por-cobrar.ajuste_de_conteo_registrado'],
};

const DETALLE =
  'Lo que se anuló no se registró solo. Si hizo una partida a mano, revérsela; después márquelo como resuelto ' +
  '(y también el registro original, si sigue pendiente).';

const DETALLE_DE_LA_REAPERTURA =
  'La liquidación que se reabrió no se registra sola. Si hizo una partida a mano, revérsela; después márquelo como ' +
  'resuelto (y también la liquidación, si sigue pendiente).';

const DETALLE_DE_LA_REAPERTURA_DE_LA_APERTURA =
  'La apertura ya incluía la liquidación que se reabrió, y eso no se corrige solo. Pida al contador la partida que la ' +
  'quite y después márquelo como resuelto.';

const DETALLE_DEL_BANCO_EN_LA_APERTURA =
  'La apertura trae el anticipo por liquidar, pero también el depósito o reembolso que después se anuló en Bancos. ' +
  'Pida al contador la partida que quite solo ese movimiento del banco y después márquelo como resuelto.';

type Dependencias = Pick<DependenciasDeHechos, 'pendientes' | 'catalogo'>;

interface Anulacion {
  origen: OrigenDePartida;
  /** El evento que anula o reabre. */
  evento: EventoParaRegla;
}

const porRevertir = (detalle: string): Generado => ({
  estado: 'con_error',
  errorCodigo: CODIGO_SIN_REGLA,
  detalle,
  reprocesar: [],
});

/**
 * Anular algo cuya alta no tiene regla, o se marcó resuelta a mano, no puede quedar en silencio: la partida que haya
 * hecho el contador sigue en el mayor. No se reversa sola.
 *
 * @returns cómo queda el hecho de la anulación, o `null` si el alta sí se contabiliza sola.
 */
export async function porRevertirAMano(
  dependencias: Dependencias,
  anulacion: Anulacion,
  contexto: ContextoDeReglas,
): Promise<Generado | null> {
  const { modulo, documentoId } = anulacion.origen;
  if (modulo === RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS) return reapertura(dependencias, anulacion, contexto);
  const nombres = ALTAS[modulo];
  if (!nombres) return null;
  const { pendientes, catalogo } = dependencias;
  const altas = await pendientes.deDocumento(nombres, documentoId);
  // La resuelta a mano cuenta aunque con la configuración de hoy el alta ya se contabilice sola.
  const aMano = altas.some(
    ({ evento, estado, resueltoAMano }) =>
      resueltoAMano ||
      (estado !== 'anterior_al_inicio' && catalogo.de(evento.nombre)?.planear(evento, contexto).tipo === 'sin_regla'),
  );
  return aMano ? porRevertir(DETALLE) : null;
}

/** Reabrir un anticipo mira solo la liquidación que deshace: la última anterior a la reapertura. */
async function reapertura(
  { pendientes }: Dependencias,
  { origen, evento }: Anulacion,
  contexto: ContextoDeReglas,
): Promise<Generado | null> {
  const dato = { llave: 'anticipoId', valor: origen.documentoId };
  const liquidaciones = await pendientes.conDato(['cuentas-por-liquidar.anticipo_liquidado'], dato);
  const ultima = liquidaciones.filter((una) => (una.evento.numero ?? 0) < (evento.numero ?? Infinity)).at(-1);
  if (!ultima || !(ultima.resueltoAMano || laAsientaElContador(ultima.evento))) return null;
  if (ultima.estado !== 'anterior_al_inicio') return porRevertir(DETALLE_DE_LA_REAPERTURA);
  if (despuesDeArmar(evento, contexto)) return porRevertir(DETALLE_DE_LA_REAPERTURA_DE_LA_APERTURA);
  return quedaElBancoSinSuInverso(evento, contexto) ? porRevertir(DETALLE_DEL_BANCO_EN_LA_APERTURA) : null;
}

/**
 * Reabierta antes de armar, la apertura ya trae el anticipo por liquidar. Solo sobra el depósito o el reembolso cuando
 * su inverso tiene fecha desde el inicio, porque la apertura no lo trae.
 */
function quedaElBancoSinSuInverso(evento: EventoParaRegla, { fechaDeInicio }: ContextoDeReglas): boolean {
  const { fecha, anulacionEnBancos } =
    datosDelEvento<EventosDominio['cuentas-por-liquidar.anticipo_reabierto']>(evento);
  return anulacionEnBancos === 'con_inverso' && fecha >= fechaDeInicio;
}
