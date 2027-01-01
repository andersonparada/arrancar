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

type TipoDeCuenta = 'balance' | 'resultados';

/**
 * Carga lo que la regla de CT-ORI-m necesita saber del origen: el tipo de cada cuenta y el enlace de hoy. Recuerda lo que
 * ya leyó, así que **no se guarda de un evento al siguiente**: los enlaces cambian y cada empresa tiene los suyos.
 */
export class CuentasSegunElOrigen {
  private readonly armador: ArmadorDeLineas;
  private readonly tipos = new Map<string, TipoDeCuenta>();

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

  async tipoDe(cuentaId: string): Promise<TipoDeCuenta | undefined> {
    await this.leerTipos([cuentaId]);
    return this.tipos.get(cuentaId);
  }

  /** Las líneas de esas partidas listas para la regla; `usado` se comparte entre las líneas de una misma partida. */
  async de(partidas: readonly Partida[], usado: Map<string, number>): Promise<OrigenDeLasLineas> {
    const lineas = porAntiguedad(partidas).flatMap((partida) => partida.lineas);
    await this.leerTipos(lineas.map(({ cuentaId }) => cuentaId));
    return { lineas, usado, tipoDe: (id) => this.tipos.get(id) };
  }

  private async leerTipos(ids: readonly string[]): Promise<void> {
    const faltan = [...new Set(ids)].filter((id) => !this.tipos.has(id));
    if (faltan.length === 0) return;
    for (const cuenta of await this.dependencias.cuentas.buscarVarias(faltan))
      this.tipos.set(cuenta.id.valor, cuenta.tipo);
  }

  /** La línea según el origen, o `null` si el origen no dice nada de ella. */
  async repartir(linea: LineaPlanificada, origen: OrigenDeLasLineas): Promise<ParteDeLinea[] | null> {
    const hoy = await this.hoy(linea);
    const tipoDeHoy = hoy ? await this.tipoDe(hoy) : undefined;
    const tipoDe = (id: string) => (id === hoy ? tipoDeHoy : origen.tipoDe(id));
    return segunLasCuentasDelOrigen(linea, hoy, { ...origen, tipoDe });
  }

  /** Cada línea por la regla; la que no la dice queda como está. */
  async completar(
    lineas: readonly LineaPlanificada[],
    partidas: readonly Partida[],
    opciones: Pick<OrigenDeLasLineas, 'conLaCuentaOriginal' | 'soloLaMismaFuncion'> = {},
  ): Promise<LineaPlanificada[]> {
    const origen = { ...(await this.de(partidas, new Map())), ...opciones };
    const completas: LineaPlanificada[] = [];
    for (const linea of lineas) {
      const partes = miraElOrigen(linea) ? await this.repartir(linea, origen) : null;
      completas.push(...(partes?.map((parte) => parte.linea) ?? [linea]));
    }
    return completas;
  }
}
