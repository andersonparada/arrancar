import type { ParteDeLinea } from '../../../dominio/hechos/cuenta-segun-el-origen.js';
import type { LineaPlanificada, OrigenDePartida, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import { BuscadorDelOrigen } from './buscador-del-origen.js';
import { CuentasSegunElOrigen, miraElOrigen, porAntiguedad } from './cuentas-segun-el-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { laMayor, type Hecho } from './salida-resuelta.js';

/** Lo que se comparte entre las líneas de una partida que corrige. */
interface Correccion {
  ejercicio: number;
  usado: Map<string, number>;
}

const corrige = (linea: LineaPlanificada) => !!linea.corrigeA && miraElOrigen(linea);

/**
 * El recálculo de un costo corrige la cuenta que de verdad cargó la salida o el reparto (CT-ORI-m, H11). Solo mira las
 * partidas del ejercicio en que cae; si ahí no hay nada, la diferencia es de este año y va por el enlace de hoy, salvo
 * lo que un año anterior cargó a una cuenta de balance y hoy iría a resultados.
 */
export class CorrectorDelRecalculo {
  private readonly buscador: BuscadorDelOrigen;
  private readonly cuentas: CuentasSegunElOrigen;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.buscador = new BuscadorDelOrigen(dependencias);
    this.cuentas = new CuentasSegunElOrigen(dependencias);
  }

  async completar(plan: PartidaPlanificada, hecho: Hecho): Promise<PartidaPlanificada> {
    if (!plan.lineas.some(corrige)) return plan;
    const principales = await this.buscador.principales(plan.origen, hecho.contexto);
    const noAntesDe = porAntiguedad(principales)[0]?.fecha;
    const desde = laMayor(plan.fechaDelHecho, noAntesDe ?? '');
    const dia = await this.dependencias.calendario.primerDiaAbierto(desde);
    const correccion = { ejercicio: Number(dia.slice(0, 4)), usado: new Map<string, number>() };
    const lineas: LineaPlanificada[] = [];
    for (const linea of plan.lineas) lineas.push(...(await this.completarLinea(linea, correccion)));
    return { ...plan, lineas, noAntesDe };
  }

  private async completarLinea(linea: LineaPlanificada, correccion: Correccion): Promise<LineaPlanificada[]> {
    if (!corrige(linea)) return [linea];
    for (const documento of linea.corrigeA!) {
      const partes = await this.partesEn(linea, documento, {
        ...correccion,
        cuales: ({ ejercicio }) => ejercicio === correccion.ejercicio,
      });
      if (partes) return partes.map((parte) => parte.linea);
    }
    return (await this.deAnosAnteriores(linea, correccion)) ?? [linea];
  }

  private async partesEn(
    linea: LineaPlanificada,
    documento: OrigenDePartida,
    { usado, cuales }: Correccion & { cuales: (partida: Partida) => boolean },
  ): Promise<ParteDeLinea[] | null> {
    const vigentes = await this.dependencias.origenes.vigentesDe(documento);
    const partidas = vigentes.filter((partida) => cuales(partida) && !partida.instantanea().deLoRecogido);
    if (partidas.length === 0) return null;
    return this.cuentas.repartir(linea, await this.cuentas.de(partidas, usado));
  }

  /** Lo que un año anterior dejó en balance no se vuelve gasto este año: se corrige donde está. */
  private async deAnosAnteriores(linea: LineaPlanificada, correccion: Correccion): Promise<LineaPlanificada[] | null> {
    const hoy = await this.cuentas.hoy(linea);
    if (hoy && (await this.cuentas.tipoDe(hoy)) === 'balance') return null;
    for (const documento of linea.corrigeA!) {
      const partes = await this.partesEn(linea, documento, {
        ...correccion,
        cuales: ({ ejercicio }) => ejercicio < correccion.ejercicio,
      });
      if (partes?.every(({ tipoDelOrigen }) => tipoDelOrigen === 'balance')) return partes.map(({ linea }) => linea);
    }
    return null;
  }
}
