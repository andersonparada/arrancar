import type { AnotacionDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import { anioDe } from '../../core/calendario/dominio/fecha-iso.js';
import type { HistorialDeLaPersona, LectorDeHistorialDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { CalendarioDelGoce } from './puertos/puertos-de-vacaciones.js';

/** Las fechas de las incapacidades por año; con una sola no hay días entre dos, y no hace falta el calendario. */
function incapacidadesPorAnio(anotaciones: readonly AnotacionDeFiniquito[]): [number, string[]][] {
  const fechas = anotaciones
    .filter(({ igss }) => igss)
    .map(({ fecha }) => fecha)
    .sort();
  if (fechas.length < 2) return [];
  const porAnio = new Map<number, string[]>();
  for (const fecha of fechas) porAnio.set(anioDe(fecha), [...(porAnio.get(anioDe(fecha)) ?? []), fecha]);
  return [...porAnio];
}

/** El historial del finiquito con los asuetos de la persona alrededor de sus incapacidades. */
export class LectorDeHistorialConAsuetos implements LectorDeHistorialDeFiniquito {
  readonly pendientes: LectorDeHistorialDeFiniquito['pendientes'];
  readonly conReintegroPorPagar: LectorDeHistorialDeFiniquito['conReintegroPorPagar'];
  readonly nombres: LectorDeHistorialDeFiniquito['nombres'];

  constructor(
    private readonly lector: LectorDeHistorialDeFiniquito,
    private readonly calendario: CalendarioDelGoce,
  ) {
    this.pendientes = lector.pendientes.bind(lector);
    this.conReintegroPorPagar = lector.conReintegroPorPagar.bind(lector);
    this.nombres = lector.nombres.bind(lector);
  }

  async historial(
    planillaId: string,
    trabajadorIds: string[],
    relacionIds?: string[],
  ): Promise<Map<string, HistorialDeLaPersona>> {
    const historiales = await this.lector.historial(planillaId, trabajadorIds, relacionIds);
    for (const [trabajadorId, historial] of historiales) {
      const asuetos = await this.asuetosDe(trabajadorId, historial.anotaciones ?? []);
      if (asuetos.length > 0) historial.asuetos = asuetos;
    }
    return historiales;
  }

  private async asuetosDe(trabajadorId: string, anotaciones: readonly AnotacionDeFiniquito[]): Promise<string[]> {
    const asuetos: string[] = [];
    for (const [anio, fechas] of incapacidadesPorAnio(anotaciones)) {
      const periodo = { desde: fechas[0]!, hasta: `${anio}-12-31` };
      const calendario = await this.calendario.de(trabajadorId, periodo);
      asuetos.push(...(calendario?.asuetos ?? []).map(({ fecha }) => fecha));
    }
    return asuetos;
  }
}
