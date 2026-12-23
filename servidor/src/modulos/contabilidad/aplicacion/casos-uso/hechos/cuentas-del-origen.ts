import { cargadoPorElOrigen, lineasDesdeElOrigen } from '../../../dominio/hechos/haber-del-origen.js';
import type { PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Pone en una partida las cuentas que de verdad usó la partida vigente de su origen, aunque un enlace cambie después. */
export class CuentasDelOrigen {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'origenes' | 'enlaces' | 'proveedores'>) {}

  async aplicar(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    return this.conElHaberDelOrigen(await this.conLaCajaDelOrigen(plan));
  }

  /** Sin partidas vigentes queda como está: el generador la descarta. */
  private async conElHaberDelOrigen(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    const { haberDelOrigen, origen, lineas } = plan;
    if (!haberDelOrigen) return plan;
    const { origenes, enlaces, proveedores } = this.dependencias;
    const vigentes = await origenes.vigentesDe(origen);
    if (vigentes.length === 0) return plan;
    const cargos = cargadoPorElOrigen(
      vigentes.flatMap((partida) => partida.lineas),
      haberDelOrigen.marca,
    );
    const armador = new ArmadorDeLineas(enlaces, proveedores);
    const destino = await armador.cuentaDeLinea(lineas.find(({ debe }) => debe > 0)!);
    return { ...plan, lineas: lineasDesdeElOrigen(lineas, { cargos, destino }) };
  }

  /** La línea de caja del Haber lleva la cuenta que abonó el origen indicado, si tiene partida vigente. */
  private async conLaCajaDelOrigen(plan: PartidaPlanificada): Promise<PartidaPlanificada> {
    if (!plan.cajaDelOrigen) return plan;
    const [original] = await this.dependencias.origenes.vigentesDe(plan.cajaDelOrigen);
    const cuentaId = original?.lineas.find(({ haber }) => haber > 0)?.cuentaId;
    if (!cuentaId) return plan;
    return { ...plan, lineas: plan.lineas.map((linea) => (linea.haber > 0 ? { ...linea, cuentaId } : linea)) };
  }
}
