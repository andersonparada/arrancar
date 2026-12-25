/**
 * Lo que una resolución del juzgado suelta de una línea frenada (`docs/modulos/diseno-planilla.md` §43.16, paso 6a): la
 * disputa de hoy menos la que habría dejando delante solo las órdenes que la resolución no nombra.
 */
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import { atrasosQueFrenan, medirRetenciones } from './disputa-de-la-retencion.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

export interface PedidoDeLiberable {
  lineaId: string;
  /** La orden de la ficha de la resolución y las que nombra. */
  nombradas: readonly string[];
  /** `freno_por_alimentos_posteriores = 'siempre'`. */
  siempre: boolean;
}

export interface Liberable {
  /** Lo que de la línea está en disputa hoy (centavos). */
  enDisputa: number;
  /** Lo más que se puede pedir liberar, sin lo ya pagado ni lo autorizado que sirve (R9). */
  maximo: number;
}

/** Tras el cese, la orden de la línea se mide sin la terminación que está por autorizar. */
const comoSiSiguiera = (orden: OrdenParaMedir, linea: LineaRetenida): OrdenParaMedir =>
  linea.trasElCese && orden.descuento.id === linea.descuentoId ? { ...orden, sinEfectoDesde: null } : orden;

/**
 * La persona como si las órdenes nombradas, salvo la de la línea, no estuvieran: sin el piso ni lo detenido por un no
 * pagar, que la resolución levanta. Cada línea conserva lo que ya se le pagó. Tras el cese, la orden de la línea pide
 * lo que pidió al calcular y no cuenta su terminación por autorizar: así solo se mide lo que frenan otras.
 */
function sinLasNombradas(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  nombradas: readonly string[],
): RetencionesDeUnaPersona {
  const fuera = new Set(nombradas.filter((id) => id !== linea.descuentoId));
  return {
    ...persona,
    lineas: persona.lineas.map((otra) => ({
      ...otra,
      piso: 0,
      comoAlCalcular: otra.lineaId === linea.lineaId && linea.trasElCese,
    })),
    ordenes: new Map([...persona.ordenes].map(([id, orden]) => [id, { ...orden, detieneTodo: false, detenido: 0 }])),
    paraMedir: new Map(
      [...persona.paraMedir].map(([reciboId, ordenes]) => [
        reciboId,
        ordenes.filter(({ descuento }) => !fuera.has(descuento.id)).map((orden) => comoSiSiguiera(orden, linea)),
      ]),
    ),
  };
}

/** ¿La orden se había recibido o regía cuando terminó el período? Con la versión de hoy o la que está por autorizar. */
const alcanza = ({ descuento, pediria }: OrdenParaMedir, hasta: string): boolean =>
  [descuento, pediria ?? descuento].some(
    ({ fechaDeInicio, fechaDeNotificacion }) =>
      fechaDeInicio <= hasta || (fechaDeNotificacion !== null && fechaDeNotificacion <= hasta),
  );

/**
 * La medida hipotética para lo que se frena de la línea entera: lo liberado que de ella ya salió cuenta como sin
 * entregar, para descontarle después lo consentido una sola vez; el de las demás líneas sigue contando como pagado,
 * para que los atrasos con cifra no vuelvan a caer en ellas y dejen libre la que se mide.
 */
const conLaLineaEnBruto = (persona: RetencionesDeUnaPersona, lineaId: string): RetencionesDeUnaPersona => ({
  ...persona,
  lineas: persona.lineas.map((otra) => (otra.lineaId === lineaId ? { ...otra, pagadoLiberado: 0 } : otra)),
});

/**
 * Lo de la línea que frenan las órdenes que la resolución no nombra. Sin la medición del recibo no se sabe cuánto es:
 * si alguna la alcanza, todo. Tras el cese y sin ninguna, nada: la disputa era solo por la propia orden.
 */
function frenanLasDemas(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  { nombradas, siempre }: Omit<PedidoDeLiberable, 'lineaId'>,
): number {
  const demas = (persona.paraMedir.get(linea.reciboId) ?? []).filter(
    ({ descuento }) => descuento.id !== linea.descuentoId && !nombradas.includes(descuento.id),
  );
  if (linea.trasElCese && demas.length === 0) return 0;
  const sinMedicion = !persona.recibos.has(linea.reciboId);
  if (sinMedicion && demas.some((orden) => alcanza(orden, linea.periodoHasta))) return linea.monto;
  const sinNombradas = conLaLineaEnBruto(sinLasNombradas(persona, linea, nombradas), linea.lineaId);
  return medirRetenciones(sinNombradas, { siempre }).get(linea.lineaId)!.enDisputa;
}

/**
 * Lo de las órdenes que la resolución no nombra que todavía hay que dejar sin entregar. Lo que de ellas ya soltó una
 * liberación cuya resolución sí las nombraba no se reserva otra vez.
 */
function porReservar(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  { nombradas, siempre }: Omit<PedidoDeLiberable, 'lineaId'>,
): number {
  const frenanCon = (otras: readonly string[]) =>
    frenanLasDemas(persona, linea, { siempre, nombradas: [...nombradas, ...otras] });
  const frenado = frenanCon([]);
  const levantado = (otras: readonly string[]) => Math.max(0, frenado - frenanCon(otras));
  const consentido = linea.liberaciones.reduce(
    (suma, liberacion) => suma + Math.min(liberacion.monto, levantado(liberacion.nombradas)),
    0,
  );
  return frenado - Math.min(consentido, levantado(linea.liberaciones.flatMap((otra) => otra.nombradas)));
}

/**
 * Lo que los atrasos de las órdenes sin nombrar toman de lo que la línea tiene sin entregar. Lo que ya salió liberado
 * no les abona: por eso no se le descuenta ningún consentimiento.
 */
function atrasosDeLasDemas(
  persona: RetencionesDeUnaPersona,
  linea: LineaRetenida,
  { nombradas, siempre }: Omit<PedidoDeLiberable, 'lineaId'>,
): number {
  const sinNombradas = sinLasNombradas(persona, linea, nombradas);
  return atrasosQueFrenan(sinNombradas, { siempre }).get(linea.lineaId) ?? 0;
}

/** Lo que la resolución suelta de la línea. Las condiciones que ella debe cumplir las exige la base. */
export function loLiberable(
  persona: RetencionesDeUnaPersona,
  { lineaId, nombradas, siempre }: PedidoDeLiberable,
): Liberable | null {
  const linea = persona.lineas.find((otra) => otra.lineaId === lineaId);
  if (!linea) return null;
  const { enDisputa, devuelto } = medirRetenciones(persona, { siempre }).get(lineaId)!;
  const pedido = { nombradas, siempre };
  const reservado = Math.max(porReservar(persona, linea, pedido), atrasosDeLasDemas(persona, linea, pedido));
  const porPagar = Math.max(0, linea.monto - devuelto - linea.pagadoLibre - linea.pagadoLiberado);
  const suelta = Math.min(enDisputa - reservado - linea.pagadoLiberado, porPagar - reservado);
  return { enDisputa, maximo: Math.max(0, suelta - linea.liberable) };
}
