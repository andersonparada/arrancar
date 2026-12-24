import type { AvisoDelHecho, LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciaDelOrigen } from '../../../dominio/hechos/dependencia-del-origen.js';
import type { Partida } from '../../../dominio/partida.js';
import { CuentasSegunElOrigen, miraElOrigen, porAntiguedad } from './cuentas-segun-el-origen.js';
import type { ParteDeLinea } from '../../../dominio/hechos/cuenta-segun-el-origen.js';
import { laMayor } from './salida-resuelta.js';
import { BuscadorDelOrigen, type HechoQueDepende } from './buscador-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { LectorDeHistoria } from './lector-de-historia.js';
import { lineasPorHistoria } from './lineas-por-historia.js';

type Dependencias = Pick<
  DependenciasDeHechos,
  'origenes' | 'pendientes' | 'catalogo' | 'calendario' | 'enlaces' | 'proveedores' | 'cuentas'
>;

type Lado = NonNullable<DependenciaDelOrigen['lado']>;

interface Reemplazo {
  lineas: LineaPlanificada[];
  aviso?: AvisoDelHecho;
  motivoSinPartida?: string;
  noAntesDe?: string;
}

const esDelLado = (linea: LineaPlanificada, lado: Lado) => (lado === 'haber' ? linea.haber : linea.debe) > 0;

/** La partida con un lado reemplazado; el Debe va siempre primero. */
function conElLado(plan: PartidaPlanificada, lado: Lado, lineas: LineaPlanificada[]): PartidaPlanificada {
  const otro = plan.lineas.filter((linea) => esDelLado(linea, lado === 'haber' ? 'debe' : 'haber'));
  return { ...plan, lineas: lado === 'haber' ? [...otro, ...lineas] : [...lineas, ...otro] };
}

/**
 * Completa el lado de una partida que depende de otra (`segunElOrigen`) con lo que de verdad pasó con el documento de
 * origen, nunca deduciéndolo de las fechas (dictamen del 2026-12-21):
 * - A: el origen tiene partida vigente: se compara el ejercicio de su fecha de efecto (el menor entre las vigentes) con el
 *   de la fecha en que de verdad queda la partida de la asignación (`primerDiaAbierto`);
 * - B: el origen quedó `anterior_al_inicio` (lo recogió la apertura) o `sin_partida` (nunca se reconoció su gasto), o no se
 *   sabe dónde quedó: a la transitoria (`apertura_por_regularizar`; P-2 = a);
 * - C: el hecho del origen no existe, está pendiente o con error: la partida espera.
 */
export class ResolutorDelOrigen {
  private readonly buscador: BuscadorDelOrigen;
  private readonly historia: LectorDeHistoria;

  constructor(private readonly dependencias: Dependencias) {
    this.buscador = new BuscadorDelOrigen(dependencias);
    this.historia = new LectorDeHistoria(dependencias);
  }

  /** Una por consulta: recuerda los enlaces que lee y este caso de uso vive lo que el servidor. */
  private get segunElOrigen(): CuentasSegunElOrigen {
    return new CuentasSegunElOrigen(this.dependencias);
  }

  /** @throws OrigenPorContabilizar si el origen aún no se contabiliza (caso C). */
  async completar(plan: PartidaPlanificada, hecho: HechoQueDepende): Promise<PartidaPlanificada> {
    const { segunElOrigen } = plan;
    if (!segunElOrigen) return plan;
    const resuelto = await this.lineasSegun(plan, { segun: segunElOrigen, hecho });
    const completa = conElLado(plan, segunElOrigen.lado ?? 'haber', resuelto.lineas);
    const { aviso, motivoSinPartida, noAntesDe } = resuelto;
    return { ...completa, aviso, motivoSinPartida, noAntesDe };
  }

  /** Las líneas que reemplazan al lado que depende del origen; `null` si queda el de la regla. */
  private async lineasSegun(
    plan: PartidaPlanificada,
    { segun, hecho }: { segun: DependenciaDelOrigen; hecho: HechoQueDepende },
  ): Promise<Reemplazo> {
    const partidas = await this.buscador.partidas(segun, hecho);
    if (!partidas) return { lineas: segun.recogidoPorLaApertura, motivoSinPartida: segun.motivoSiLaRecogioLaApertura };
    const noAntesDe = porAntiguedad(partidas.principales)[0]!.fecha;
    const delOrigen = Math.min(...partidas.principales.map((partida) => partida.ejercicio));
    const ejercicio = await this.ejercicioDondeQueda(laMayor(plan.fechaDelHecho, noAntesDe));
    if (delOrigen >= ejercicio)
      return { noAntesDe, lineas: await this.delMismoEjercicio(plan, { segun, todas: partidas.todas }) };
    const lineas = segun.historia
      ? await lineasPorHistoria(this.historia, {
          ...{ plan, historia: segun.historia, hecho },
          ...{ ejercicio, ejercicioDeLaCompra: delOrigen },
        })
      : await this.deEjercicioAnterior(plan, { segun, todas: partidas.todas });
    return { noAntesDe, lineas, aviso: segun.avisoDeEjercicioAnterior };
  }

  /** De otro año, solo lo que fue de balance vuelve a su cuenta: nunca se abona un gasto que este año no tuvo. */
  private async deEjercicioAnterior(
    plan: PartidaPlanificada,
    { segun, todas }: { segun: DependenciaDelOrigen; todas: readonly Partida[] },
  ): Promise<LineaPlanificada[]> {
    if (!segun.conservarBalance) return segun.ejercicioAnterior;
    const originales = plan.lineas.filter((linea) => esDelLado(linea, segun.lado ?? 'haber'));
    const cuentas = this.segunElOrigen;
    const origen = await cuentas.de(todas, new Map());
    const lineas: LineaPlanificada[] = [];
    for (const [indice, original] of originales.entries()) {
      const partes = miraElOrigen(original) ? await cuentas.repartir(original, origen) : null;
      const alterna = segun.ejercicioAnterior[indice]!;
      lineas.push(...(await this.porTipoDelOrigen(partes, { original, alterna })));
    }
    return lineas;
  }

  private async porTipoDelOrigen(
    partes: ParteDeLinea[] | null,
    { original, alterna }: { original: LineaPlanificada; alterna: LineaPlanificada },
  ): Promise<LineaPlanificada[]> {
    if (!partes) {
      const hoy = await this.segunElOrigen.hoy(original);
      return [hoy && (await this.segunElOrigen.tipoDe(hoy)) === 'balance' ? original : alterna];
    }
    return partes.map(({ linea, tipoDelOrigen }) =>
      tipoDelOrigen === 'balance' ? linea : { ...alterna, debe: linea.debe, haber: linea.haber },
    );
  }

  /**
   * En el mismo ejercicio queda la regla (o la alterna si el origen abonó esa función), y cada línea sale de la cuenta
   * que la recibió.
   */
  private async delMismoEjercicio(
    plan: PartidaPlanificada,
    { segun, todas }: { segun: DependenciaDelOrigen; todas: readonly Partida[] },
  ): Promise<LineaPlanificada[]> {
    const { siElOrigenAbono, lado = 'haber' } = segun;
    const laAbono =
      siElOrigenAbono &&
      todas.some(({ lineas }) =>
        lineas.some(
          (linea) =>
            linea.rol === siElOrigenAbono.rol && linea.llave === (siElOrigenAbono.llave ?? null) && linea.haber > 0,
        ),
      );
    const delLado = laAbono ? siElOrigenAbono.lineas : plan.lineas.filter((linea) => esDelLado(linea, lado));
    return this.segunElOrigen.completar(delLado, todas);
  }

  /** El año de la fecha en que la partida de la asignación queda de verdad (el primer día abierto). */
  private async ejercicioDondeQueda(fecha: string): Promise<number> {
    return Number((await this.dependencias.calendario.primerDiaAbierto(fecha)).slice(0, 4));
  }
}
