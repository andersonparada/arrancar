import type { ParteDeLinea } from '../../../dominio/hechos/cuenta-segun-el-origen.js';
import type { LineaPlanificada, OrigenDePartida, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import { CuentasSegunElOrigen, miraElOrigen, porAntiguedad } from './cuentas-segun-el-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { laMayor } from './salida-resuelta.js';

/** Lo que se comparte entre las líneas de una partida que corrige. */
interface Correccion {
  ejercicio: number;
  /** El saldo ya gastado, por documento y, en cada uno, por cuenta. */
  usado: Map<string, Map<string, number>>;
}

interface Busqueda extends Correccion {
  cuales: (partida: Partida) => boolean;
  soloLaMismaFuncion: boolean;
  /** Si lo hallado se acepta; lo que no, no gasta saldo del documento. */
  sirve: (partes: ParteDeLinea[]) => boolean;
}

/** Primero la línea igual en todos los documentos; solo si ninguno la tiene, el punto 5 (H11). */
const PASADAS = [true, false];

const corrige = (linea: LineaPlanificada) => !!linea.corrigeA && miraElOrigen(linea);

const claveDe = ({ modulo, documentoId }: OrigenDePartida) => `${modulo}|${documentoId}`;

/** Los documentos cuyas partidas hay que leer para corregir: el propio de cada plan y donde se busca cada línea. */
const documentosDe = (planes: readonly PartidaPlanificada[]): OrigenDePartida[] => {
  const conCorreccion = planes.filter((plan) => plan.lineas.some(corrige));
  const todos = conCorreccion.flatMap((plan) => [plan.origen, ...plan.lineas.flatMap(({ corrigeA = [] }) => corrigeA)]);
  return [...new Map(todos.map((documento) => [claveDe(documento), documento])).values()];
};

function porDocumento(partidas: readonly Partida[]): Map<string, Partida[]> {
  const grupos = new Map<string, Partida[]>();
  for (const partida of partidas) {
    const { origenModulo, origenDocumentoId, deLoRecogido } = partida.instantanea();
    if (deLoRecogido) continue;
    const clave = claveDe({ modulo: origenModulo!, documentoId: origenDocumentoId! });
    grupos.set(clave, [...(grupos.get(clave) ?? []), partida]);
  }
  return grupos;
}

/**
 * El recálculo de un costo corrige la cuenta que de verdad cargó la salida o el reparto (CT-ORI-m, H11). Solo mira las
 * partidas del ejercicio en que cae; si ahí no hay nada, la diferencia es de este año y va por el enlace de hoy, salvo
 * lo que un año anterior cargó a una cuenta de balance y hoy iría a resultados. Uno por evento: lee todo de una vez.
 */
export class CorrectorDelRecalculo {
  private readonly cuentas: CuentasSegunElOrigen;
  private readonly dias = new Map<string, string>();

  private constructor(
    private readonly dependencias: DependenciasDeHechos,
    private readonly vigentes: ReadonlyMap<string, Partida[]>,
  ) {
    this.cuentas = new CuentasSegunElOrigen(dependencias);
  }

  static async para(
    dependencias: DependenciasDeHechos,
    planes: readonly PartidaPlanificada[],
  ): Promise<CorrectorDelRecalculo> {
    const documentos = documentosDe(planes);
    const partidas = documentos.length > 0 ? await dependencias.origenes.vigentesDeVarios(documentos) : [];
    return new CorrectorDelRecalculo(dependencias, porDocumento(partidas));
  }

  async completar(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    if (!plan.lineas.some(corrige)) return plan;
    const noAntesDe = porAntiguedad(this.vigentes.get(claveDe(plan.origen)) ?? [])[0]?.fecha;
    const dia = await this.diaAbierto(laMayor(plan.fechaDelHecho, noAntesDe ?? ''));
    const correccion = { ejercicio: Number(dia.slice(0, 4)), usado: new Map<string, Map<string, number>>() };
    const lineas: LineaPlanificada[] = [];
    for (const linea of plan.lineas) lineas.push(...(await this.completarLinea(linea, correccion)));
    return { ...plan, lineas, noAntesDe };
  }

  private async diaAbierto(fecha: string): Promise<string> {
    const dia = this.dias.get(fecha) ?? (await this.dependencias.calendario.primerDiaAbierto(fecha));
    this.dias.set(fecha, dia);
    return dia;
  }

  private async completarLinea(linea: LineaPlanificada, correccion: Correccion): Promise<LineaPlanificada[]> {
    if (!corrige(linea)) return [linea];
    const delAnio = await this.buscar(linea, {
      ...correccion,
      cuales: ({ ejercicio }) => ejercicio === correccion.ejercicio,
    });
    if (delAnio) return delAnio.map((parte) => parte.linea);
    return (await this.deAnosAnteriores(linea, correccion)) ?? [linea];
  }

  /** En orden, los documentos donde pudo quedar lo que la línea corrige. */
  private async buscar(
    linea: LineaPlanificada,
    busqueda: Omit<Busqueda, 'soloLaMismaFuncion' | 'sirve'> & Partial<Pick<Busqueda, 'sirve'>>,
  ): Promise<ParteDeLinea[] | null> {
    for (const soloLaMismaFuncion of PASADAS) {
      for (const documento of linea.corrigeA!) {
        const pedido = { sirve: () => true, ...busqueda, soloLaMismaFuncion };
        const partes = await this.partesEn(linea, documento, pedido);
        if (partes) return partes;
      }
    }
    return null;
  }

  private async partesEn(
    linea: LineaPlanificada,
    documento: OrigenDePartida,
    { usado, cuales, soloLaMismaFuncion, sirve }: Busqueda,
  ): Promise<ParteDeLinea[] | null> {
    const clave = claveDe(documento);
    const partidas = (this.vigentes.get(clave) ?? []).filter(cuales);
    if (partidas.length === 0) return null;
    const gastado = new Map(usado.get(clave));
    const origen = { ...(await this.cuentas.de(partidas, gastado)), soloLaMismaFuncion };
    const partes = await this.cuentas.repartir(linea, origen);
    if (!partes || !sirve(partes)) return null;
    usado.set(clave, gastado);
    return partes;
  }

  /** Lo que un año anterior dejó en balance no se vuelve gasto este año: se corrige donde está. */
  private async deAnosAnteriores(linea: LineaPlanificada, correccion: Correccion): Promise<LineaPlanificada[] | null> {
    const hoy = await this.cuentas.hoy(linea);
    if (hoy && (await this.cuentas.tipoDe(hoy)) === 'balance') return null;
    const partes = await this.buscar(linea, {
      ...correccion,
      cuales: ({ ejercicio }) => ejercicio < correccion.ejercicio,
      sirve: (halladas) => halladas.every(({ tipoDelOrigen }) => tipoDelOrigen === 'balance'),
    });
    return partes && partes.map((parte) => parte.linea);
  }
}
