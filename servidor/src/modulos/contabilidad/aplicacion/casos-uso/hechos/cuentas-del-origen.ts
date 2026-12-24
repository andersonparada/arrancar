import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Pone en una partida las cuentas que de verdad usó la partida vigente de su origen, aunque un enlace cambie después. */
export class CuentasDelOrigen {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'origenes'>) {}

  /** La línea de caja del Haber lleva la cuenta que abonó el origen indicado, si tiene partida vigente. */
  async aplicar(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    if (!plan.cajaDelOrigen) return plan;
    const [original] = await this.dependencias.origenes.vigentesDe(plan.cajaDelOrigen);
    const cuentaId = original?.lineas.find(({ haber }) => haber > 0)?.cuentaId;
    if (!cuentaId) return plan;
    return { ...plan, lineas: plan.lineas.map((linea) => (linea.haber > 0 ? { ...linea, cuentaId } : linea)) };
  }
}
