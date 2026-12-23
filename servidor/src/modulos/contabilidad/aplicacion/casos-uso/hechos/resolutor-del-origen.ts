import type { AvisoDelHecho, LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciaDelOrigen } from '../../../dominio/hechos/dependencia-del-origen.js';
import type { Partida } from '../../../dominio/partida.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import { BuscadorDelOrigen, type HechoQueDepende } from './buscador-del-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { LectorDeHistoria } from './lector-de-historia.js';
import { lineasPorHistoria } from './lineas-por-historia.js';

type Dependencias = Pick<
  DependenciasDeHechos,
  'origenes' | 'pendientes' | 'catalogo' | 'calendario' | 'enlaces' | 'proveedores' | 'cuentas'
>;

type Lado = NonNullable<DependenciaDelOrigen['lado']>;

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

  /** @throws OrigenPorContabilizar si el origen aún no se contabiliza (caso C). */
  async completar(plan: PartidaPlanificada, hecho: HechoQueDepende): Promise<PartidaPlanificada> {
    const { segunElOrigen } = plan;
    if (!segunElOrigen) return plan;
    const resuelto = await this.lineasSegun(plan, { segun: segunElOrigen, hecho });
    if (!resuelto.lineas) return plan;
    const completa = conElLado(plan, segunElOrigen.lado ?? 'haber', resuelto.lineas);
    return { ...completa, aviso: resuelto.aviso, motivoSinPartida: resuelto.motivoSinPartida };
  }

  /** Las líneas que reemplazan al lado que depende del origen; `null` si queda el de la regla. */
  private async lineasSegun(
    plan: PartidaPlanificada,
    { segun, hecho }: { segun: DependenciaDelOrigen; hecho: HechoQueDepende },
  ): Promise<{ lineas: LineaPlanificada[] | null; aviso?: AvisoDelHecho; motivoSinPartida?: string }> {
    const partidas = await this.buscador.partidas(segun, hecho);
    if (!partidas) return { lineas: segun.recogidoPorLaApertura, motivoSinPartida: segun.motivoSiLaRecogioLaApertura };
    const delOrigen = Math.min(...partidas.map((partida) => partida.ejercicio));
    const ejercicio = await this.ejercicioDondeQueda(plan.fechaDelHecho);
    if (delOrigen < ejercicio) {
      const lineas = segun.historia
        ? await lineasPorHistoria(this.historia, {
            ...{ plan, historia: segun.historia, hecho },
            ...{ ejercicio, ejercicioDeLaCompra: delOrigen },
          })
        : await this.deEjercicioAnterior(plan, segun);
      return { lineas, aviso: segun.avisoDeEjercicioAnterior };
    }
    return { lineas: await this.delMismoEjercicio(segun, partidas) };
  }

  private async deEjercicioAnterior(
    plan: PartidaPlanificada,
    segun: DependenciaDelOrigen,
  ): Promise<LineaPlanificada[]> {
    if (!segun.conservarBalance) return segun.ejercicioAnterior;
    const originales = plan.lineas.filter((linea) => esDelLado(linea, segun.lado ?? 'haber'));
    const armador = new ArmadorDeLineas(this.dependencias.enlaces, this.dependencias.proveedores);
    const lineas: LineaPlanificada[] = [];
    for (const [indice, original] of originales.entries()) {
      const [cuenta] = await this.dependencias.cuentas.buscarVarias([await armador.cuentaDeLinea(original)]);
      lineas.push(cuenta?.tipo === 'balance' ? original : segun.ejercicioAnterior[indice]!);
    }
    return lineas;
  }

  /** En el mismo ejercicio queda la regla, salvo que el origen haya abonado la cuenta alterna. */
  private async delMismoEjercicio(
    { siElOrigenAbono }: DependenciaDelOrigen,
    partidas: readonly Partida[],
  ): Promise<LineaPlanificada[] | null> {
    if (!siElOrigenAbono) return null;
    const cuentaId = await this.dependencias.enlaces.cuentaDe(siElOrigenAbono.rol, siElOrigenAbono.llave ?? null);
    const laAbono = partidas.some(({ lineas }) =>
      lineas.some((linea) => linea.cuentaId === cuentaId && linea.haber > 0),
    );
    return laAbono ? siElOrigenAbono.lineas : null;
  }

  /** El año de la fecha en que la partida de la asignación queda de verdad (el primer día abierto). */
  private async ejercicioDondeQueda(fechaDelHecho: string): Promise<number> {
    return Number((await this.dependencias.calendario.primerDiaAbierto(fechaDelHecho)).slice(0, 4));
  }
}
