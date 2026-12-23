/**
 * Qué contrato manda en una parcela cada día, contando los de los terrenos de los que es división
 * (`diseno-centros-de-costo.md` §5.1). Solo entran contratos recibidos y no anulados; no se guarda nada: se resuelve al
 * consultar, y así una división creada después queda cubierta sola.
 */

/** Un contrato recibido, con lo que decide cuándo manda. */
export interface ContratoDeLaRama {
  contratoId: string;
  numero: number;
  /** Si su renta se paga en especie (la aparcería no cuenta). */
  enEspecie: boolean;
  desde: string;
  /** El último día en que rigió; nulo si no tiene fin. */
  hasta: string | null;
  /** `completa`: sin superficie anotada; solo así alcanza a las divisiones. */
  parcelas: ReadonlyArray<{ parcelaId: string; completa: boolean }>;
}

/** La madre de cada parcela del árbol. */
export type MadresDeParcelas = ReadonlyMap<string, string | null>;

export interface TramoDeContrato {
  contratoId: string;
  desde: string;
  hasta: string | null;
}

interface Candidato {
  contrato: ContratoDeLaRama;
  distancia: number;
}

/** La parcela y sus ancestros, de la más cercana a la más lejana. */
export function lineaDe(parcelaId: string, madres: MadresDeParcelas): string[] {
  const linea = [parcelaId];
  for (let madre = madres.get(parcelaId); madre && !linea.includes(madre); madre = madres.get(madre)) linea.push(madre);
  return linea;
}

/** Los contratos que incluyen a la parcela, o completo a un ancestro suyo, con los niveles que hay de por medio. */
function candidatosDe(linea: readonly string[], contratos: readonly ContratoDeLaRama[]): Candidato[] {
  return contratos.flatMap((contrato) => {
    const distancia = linea.findIndex((id, nivel) =>
      contrato.parcelas.some((parcela) => parcela.parcelaId === id && (nivel === 0 || parcela.completa)),
    );
    return distancia < 0 ? [] : [{ contrato, distancia }];
  });
}

const rige = ({ contrato }: Candidato, fecha: string): boolean =>
  contrato.desde <= fecha && (contrato.hasta === null || contrato.hasta >= fecha);

/** El que venció más tarde antes del día; en empate, el más cercano y luego el de menor número. */
function ultimoVencido(candidatos: readonly Candidato[], fecha: string): Candidato | undefined {
  const vencidos = candidatos.filter(({ contrato }) => contrato.hasta !== null && contrato.hasta < fecha);
  return vencidos.sort(
    (a, b) =>
      b.contrato.hasta!.localeCompare(a.contrato.hasta!) ||
      a.distancia - b.distancia ||
      a.contrato.numero - b.contrato.numero,
  )[0];
}

/** Los más cercanos que rigen ese día; si ninguno rige, el último que venció. */
function ganadores(candidatos: readonly Candidato[], fecha: string): Candidato[] {
  const vigentes = candidatos.filter((candidato) => rige(candidato, fecha));
  if (vigentes.length === 0) {
    const anterior = ultimoVencido(candidatos, fecha);
    return anterior ? [anterior] : [];
  }
  const cercana = Math.min(...vigentes.map(({ distancia }) => distancia));
  return vigentes.filter(({ distancia }) => distancia === cercana);
}

/**
 * Los contratos que mandan ese día. Un contrato en dinero tapa a los de más arriba, pero no le quita a la renta en
 * especie de su mismo nivel la cosecha que cayó después de vencida: así no cambia nada para quien no divide.
 */
function mandan(candidatos: readonly Candidato[], fecha: string): string[] {
  const elegidos = ganadores(candidatos, fecha);
  const [primero] = elegidos;
  if (primero && !elegidos.some(({ contrato }) => contrato.enEspecie)) {
    const delNivel = candidatos.filter((c) => c.contrato.enEspecie && c.distancia === primero.distancia);
    const vencido = ultimoVencido(delNivel, fecha);
    if (vencido) elegidos.push(vencido);
  }
  return elegidos.map(({ contrato }) => contrato.contratoId);
}

export function diaSiguiente(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() + 1);
  return dia.toISOString().slice(0, 10);
}

/** Los días en que algo puede cambiar: cada inicio y cada día siguiente a un fin. */
function cortes(candidatos: readonly Candidato[]): string[] {
  const dias = candidatos.flatMap(({ contrato: { desde, hasta } }) =>
    hasta === null ? [desde] : [desde, diaSiguiente(hasta)],
  );
  return [...new Set(dias)].sort();
}

function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

/** Los tramos de días en que manda cada contrato sobre la parcela, con los seguidos unidos. */
export function tramosDeLaParcela(
  parcelaId: string,
  madres: MadresDeParcelas,
  contratos: readonly ContratoDeLaRama[],
): TramoDeContrato[] {
  const candidatos = candidatosDe(lineaDe(parcelaId, madres), contratos);
  const dias = cortes(candidatos);
  const tramos: TramoDeContrato[] = [];
  dias.forEach((desde, indice) => {
    const siguiente = dias[indice + 1];
    const hasta = siguiente === undefined ? null : diaAnterior(siguiente);
    for (const contratoId of mandan(candidatos, desde)) {
      const previo = tramos.find((t) => t.contratoId === contratoId && t.hasta === diaAnterior(desde));
      if (previo) previo.hasta = hasta;
      else tramos.push({ contratoId, desde, hasta });
    }
  });
  return tramos;
}

/** El contrato recibido que rige ese día más cerca de la parcela que los de `aDistancia` niveles; nulo si no hay. */
export function contratoMasCercano(
  entrada: { parcelaId: string; fecha: string; aDistancia: number },
  madres: MadresDeParcelas,
  contratos: readonly ContratoDeLaRama[],
): ContratoDeLaRama | null {
  const candidatos = candidatosDe(lineaDe(entrada.parcelaId, madres), contratos).filter(
    ({ distancia }) => distancia < entrada.aDistancia,
  );
  const [primero] = ganadores(
    candidatos.filter((candidato) => rige(candidato, entrada.fecha)),
    entrada.fecha,
  );
  return primero?.contrato ?? null;
}
