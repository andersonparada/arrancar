import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import { cuentaAbonada } from '../../../dominio/hechos/cuenta-abonada.js';
import type { LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Pone en una partida las cuentas que de verdad usó la partida vigente de su origen, aunque un enlace cambie después. */
export class CuentasDelOrigen {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'origenes'>) {}

  /** La línea de caja del Haber lleva la cuenta que abonó el origen indicado, si tiene partida vigente. */
  async aplicar(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    return this.deLaCaja({ ...plan, lineas: await unoPorUno(plan.lineas, (linea) => this.abonada(linea)) });
  }

  /** La línea que descarga lo que otro documento abonó (la nota de Bancos de un cobro). */
  private async abonada(linea: LineaPlanificada): Promise<LineaPlanificada> {
    if (!linea.cuentaAbonadaPor) return linea;
    const vigentes = await this.dependencias.origenes.vigentesDe(linea.cuentaAbonadaPor);
    const cuentaId = cuentaAbonada(vigentes.flatMap((partida) => [...partida.lineas]));
    return { ...linea, cuentaId, funcion: null };
  }

  private async deLaCaja(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    if (!plan.cajaDelOrigen) return plan;
    const [original] = await this.dependencias.origenes.vigentesDe(plan.cajaDelOrigen);
    const cuentaId = original?.lineas.find(({ haber }) => haber > 0)?.cuentaId;
    if (!cuentaId) return plan;
    return { ...plan, lineas: plan.lineas.map((linea) => (linea.haber > 0 ? { ...linea, cuentaId } : linea)) };
  }
}
