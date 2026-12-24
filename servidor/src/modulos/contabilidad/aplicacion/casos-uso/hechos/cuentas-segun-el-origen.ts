import { FaltaEnlace } from '../../../dominio/hechos/errores-de-hechos.js';
import {
  segunLasCuentasDelOrigen,
  type OrigenDeLasLineas,
  type ParteDeLinea,
} from '../../../dominio/hechos/cuenta-segun-el-origen.js';
import type { LineaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

type Dependencias = Pick<DependenciasDeHechos, 'enlaces' | 'proveedores' | 'cuentas'>;

/** Las partidas de la más antigua a la más nueva. */
export const porAntiguedad = (partidas: readonly Partida[]): Partida[] =>
  partidas.toSorted(
    (a, b) => a.fecha.localeCompare(b.fecha) || (a.instantanea().numero ?? 0) - (b.instantanea().numero ?? 0),
  );

/** Las que ya traen su cuenta, y las de proveedores (su llave sale del proveedor), no se miran en el origen. */
export const miraElOrigen = ({ cuentaId, proveedorId }: LineaPlanificada) => !cuentaId && !proveedorId;

/** Carga lo que la regla de CT-ORI-m necesita saber del origen: el tipo de cada cuenta y el enlace de hoy. */
export class CuentasSegunElOrigen {
  private readonly armador: ArmadorDeLineas;

  constructor(private readonly dependencias: Dependencias) {
    this.armador = new ArmadorDeLineas(dependencias.enlaces, dependencias.proveedores);
  }

  /** La cuenta que hoy tocaría, o `null` si falta el enlace. */
  async hoy(linea: LineaPlanificada): Promise<string | null> {
    try {
      return await this.armador.cuentaDeLinea(linea);
    } catch (error) {
      if (error instanceof FaltaEnlace) return null;
      throw error;
    }
  }

  async tipoDe(cuentaId: string): Promise<'balance' | 'resultados' | undefined> {
    const [cuenta] = await this.dependencias.cuentas.buscarVarias([cuentaId]);
    return cuenta?.tipo;
  }

  /** Las líneas de esas partidas listas para la regla; `usado` se comparte entre las líneas de una misma partida. */
  async de(partidas: readonly Partida[], usado: Map<string, number>): Promise<OrigenDeLasLineas> {
    const lineas = porAntiguedad(partidas).flatMap((partida) => partida.lineas);
    const ids = [...new Set(lineas.map(({ cuentaId }) => cuentaId))];
    const cuentas = await this.dependencias.cuentas.buscarVarias(ids);
    const tipos = new Map(cuentas.map((cuenta) => [cuenta.id.valor, cuenta.tipo]));
    return { lineas, usado, tipoDe: (id) => tipos.get(id) };
  }

  /** La línea según el origen, o `null` si el origen no dice nada de ella. */
  async repartir(linea: LineaPlanificada, origen: OrigenDeLasLineas): Promise<ParteDeLinea[] | null> {
    const hoy = await this.hoy(linea);
    const tipoDeHoy = hoy ? await this.tipoDe(hoy) : undefined;
    const tipoDe = (id: string) => (id === hoy ? tipoDeHoy : origen.tipoDe(id));
    return segunLasCuentasDelOrigen(linea, hoy, { ...origen, tipoDe });
  }

  /** Cada línea por la regla; la que no la dice queda como está. */
  async completar(lineas: readonly LineaPlanificada[], partidas: readonly Partida[]): Promise<LineaPlanificada[]> {
    const origen = await this.de(partidas, new Map());
    const completas: LineaPlanificada[] = [];
    for (const linea of lineas) {
      const partes = miraElOrigen(linea) ? await this.repartir(linea, origen) : null;
      completas.push(...(partes?.map((parte) => parte.linea) ?? [linea]));
    }
    return completas;
  }
}
