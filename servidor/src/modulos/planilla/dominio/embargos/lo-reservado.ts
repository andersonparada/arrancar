/**
 * Lo que de una línea hay que dejar sin entregar por las órdenes que una resolución no nombra
 * (`docs/modulos/diseno-planilla.md` §43.16, paso 6a).
 */
import { atrasosDeLasDemas, frenanLasDemas, type PedidoSobreUnaLinea } from './frenan-las-demas.js';
import type { LineaRetenida, LiberacionDeLaLinea, RetencionesDeUnaPersona } from './retencion.js';

/** Con más órdenes que combinar no se descuenta ningún consentimiento: se frena de más. */
export const ORDENES_QUE_SE_COMBINAN = 10;

const combinaciones = (ids: readonly string[]): string[][] =>
  ids.reduce<string[][]>((grupos, id) => [...grupos, ...grupos.map((grupo) => [...grupo, id])], [[]]);

/** Lo ya salido o autorizado con una resolución que nombraba a alguna orden del grupo. */
const salioNombrandoAlguna = (liberaciones: readonly LiberacionDeLaLinea[], grupo: readonly string[]): number =>
  liberaciones
    .filter(({ nombradas }) => nombradas.some((id) => grupo.includes(id)))
    .reduce((suma, { monto }) => suma + monto, 0);

/** Las órdenes sin nombrar que alguna liberación de la línea sí nombró: las únicas con algo que descontarles. */
function yaConsentidoras(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  nombradas: readonly string[],
): string[] {
  const antes = new Set(linea.liberaciones.flatMap((liberacion) => liberacion.nombradas));
  return (persona.paraMedir.get(linea.reciboId) ?? [])
    .map(({ descuento }) => descuento.id)
    .filter((id) => id !== linea.descuentoId && !nombradas.includes(id) && antes.has(id));
}

/**
 * Lo consentido se descuenta con un tope por orden: para cada grupo de órdenes sin nombrar, lo que el grupo solo frena
 * menos lo que salió nombrando a alguna de ellas. Las que ninguna liberación nombró están en todos los grupos (una
 * orden más nunca frena menos). Además, cada liberación no descuenta más de lo que nombrar sus órdenes levanta.
 */
function porReservar(persona: RetencionesDeUnaPersona, linea: LineaRetenida, pedido: PedidoSobreUnaLinea): number {
  const frenanSin = (otras: readonly string[]) =>
    frenanLasDemas(persona, linea, { ...pedido, nombradas: [...pedido.nombradas, ...otras] });
  const frenado = frenanSin([]);
  const consentidoras = yaConsentidoras(persona, linea, pedido.nombradas);
  if (consentidoras.length > ORDENES_QUE_SE_COMBINAN) return frenado;
  const consentido = linea.liberaciones.reduce(
    (suma, { monto, nombradas }) => suma + Math.min(monto, Math.max(0, frenado - frenanSin(nombradas))),
    0,
  );
  const porGrupo = combinaciones(consentidoras).map(
    (grupo) =>
      frenanSin(consentidoras.filter((id) => !grupo.includes(id))) - salioNombrandoAlguna(linea.liberaciones, grupo),
  );
  return Math.max(frenado - consentido, ...porGrupo);
}

/** Nunca menos que lo que los atrasos de las órdenes sin nombrar toman de lo que la línea tiene sin entregar. */
export const loReservado = (
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  pedido: PedidoSobreUnaLinea,
): number => Math.max(porReservar(persona, linea, pedido), atrasosDeLasDemas(persona, linea, pedido));
