import { informanteDe } from '../../../dominio/hechos/auxiliares-de-la-apertura.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { LineaDePartida } from '../../../dominio/linea-de-partida.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

export interface DeQueApertura {
  /** La base guarda la apertura de cada módulo con la empresa como documento de origen. */
  empresaId: string;
  /** El módulo dueño de lo que está por asignar. */
  destino: string;
}

/** El módulo que puso en la apertura el saldo del rol; `null` si ninguno. */
function moduloDe({ rol }: LineaPlanificada, destino: string): string | null {
  const informante = informanteDe(rol);
  if (informante.tipo === 'destino') return destino;
  return informante.tipo === 'modulo' ? informante.modulo : null;
}

/** La línea de la apertura que trajo lo mismo: su rol y, si lo tiene, su tercero o su llave. */
const trajoLoMismo = (linea: LineaPlanificada, terceroId: string | null) => (de: LineaDePartida) => {
  if (de.rol !== linea.rol) return false;
  if (terceroId) return de.terceroId === terceroId;
  return linea.llave === undefined || de.llave === linea.llave;
};

/** Lo que quita algo recogido usa la cuenta que usó la apertura, aunque el enlace haya cambiado (CT-ORI-m). */
export class CuentasDeLaApertura {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'origenes' | 'proveedores'>) {}

  async completar(lineas: readonly LineaPlanificada[], apertura: DeQueApertura): Promise<LineaPlanificada[]> {
    const completas: LineaPlanificada[] = [];
    for (const linea of lineas) completas.push(await this.completarLinea(linea, apertura));
    return completas;
  }

  /** Sin una sola cuenta que responda, sigue el enlace de hoy. */
  private async completarLinea(linea: LineaPlanificada, apertura: DeQueApertura): Promise<LineaPlanificada> {
    const modulo = linea.cuentaId ? null : moduloDe(linea, apertura.destino);
    if (!modulo) return linea;
    const origen = { modulo, documentoId: apertura.empresaId };
    const partidas = await this.dependencias.origenes.vigentesDe(origen);
    const terceroId = await this.terceroDe(linea);
    const halladas = partidas.flatMap(({ lineas }) => lineas).filter(trajoLoMismo(linea, terceroId));
    if (new Set(halladas.map(({ cuentaId }) => cuentaId)).size !== 1) return linea;
    const { cuentaId, llave } = halladas[0]!;
    return { ...linea, cuentaId, funcion: { rol: linea.rol, llave } };
  }

  private async terceroDe({ proveedorId, terceroId }: LineaPlanificada): Promise<string | null> {
    if (!proveedorId) return terceroId ?? null;
    return (await this.dependencias.proveedores.de([proveedorId])).get(proveedorId)?.terceroId ?? null;
  }
}
