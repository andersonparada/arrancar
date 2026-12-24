import { textoDelMovimientoDeOtroAnio } from '../../../dominio/hechos/avisos-de-reclasificacion.js';
import type { LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import {
  reclasificacionDeOtroAnio,
  type LineaConSuCuenta,
} from '../../../dominio/hechos/reclasificacion-de-otro-anio.js';
import type { Partida } from '../../../dominio/partida.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import { CuentasSegunElOrigen, porAntiguedad } from './cuentas-segun-el-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { laMayor, type Resuelta } from './salida-resuelta.js';

interface Movimiento {
  plan: PartidaPlanificada;
  /** Sus partidas vigentes, de la más antigua a la más nueva. */
  vigentes: Partida[];
  cuentas: CuentasSegunElOrigen;
}

/**
 * Cambia el concepto de un movimiento ya contabilizado (CT-ORI-n, H10): lo viejo sale de la cuenta que de verdad lo
 * recibió y, si la partida del movimiento es de un ejercicio anterior al del cambio, no mueve resultados de este año.
 */
export class ReclasificadorDeMovimiento {
  constructor(private readonly dependencias: DependenciasDeHechos) {}

  /** @throws FaltaEnlace */
  async completar(plan: PartidaPlanificada): Promise<Resuelta> {
    const todas = await this.dependencias.origenes.vigentesDe(plan.origen);
    const vigentes = porAntiguedad(todas.filter((partida) => !partida.instantanea().deLoRecogido));
    // Sin partida del movimiento no hay qué reclasificar; si el alta está por contabilizarse, el generador la espera.
    if (vigentes.length === 0) return { partida: plan };
    const movimiento = { plan, vigentes, cuentas: new CuentasSegunElOrigen(this.dependencias) };
    const noAntesDe = vigentes[0]!.fecha;
    const dia = await this.dependencias.calendario.primerDiaAbierto(laMayor(plan.fechaDelHecho, noAntesDe));
    const quedoEn = Math.min(...vigentes.map((partida) => partida.ejercicio));
    if (quedoEn >= Number(dia.slice(0, 4)))
      return { partida: { ...plan, noAntesDe, lineas: await this.desdeSusCuentas(movimiento) } };
    return this.deOtroAnio(movimiento, quedoEn);
  }

  /** Lo que sale, según las partidas del movimiento; lo que entra queda como lo dijo la regla. */
  private async desdeSusCuentas(
    { plan, vigentes, cuentas }: Movimiento,
    opciones: { conLaCuentaOriginal?: boolean } = {},
  ): Promise<LineaPlanificada[]> {
    const salen = plan.lineas.filter(({ sale }) => sale);
    const entran = plan.lineas.filter(({ sale }) => !sale);
    return [...(await cuentas.completar(salen, vigentes, opciones)), ...entran];
  }

  private async deOtroAnio(movimiento: Movimiento, quedoEn: number): Promise<Resuelta> {
    const lineas = await this.desdeSusCuentas(movimiento, { conLaCuentaOriginal: true });
    const resultado = reclasificacionDeOtroAnio(await this.conSuCuenta(lineas, movimiento.cuentas));
    const { plan } = movimiento;
    const hayPartida = resultado.lineas.length > 0;
    const aviso = resultado.tocaResultados ? ('reclasificacion_de_ejercicio_anterior' as const) : undefined;
    const detalle = aviso && textoDelMovimientoDeOtroAnio(quedoEn, hayPartida);
    if (hayPartida) return { partida: { ...plan, lineas: resultado.lineas, aviso }, detalle };
    const fechaDelHecho = await this.dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
    return { omitida: 'sin_partida', aviso, detalle, fechaDelHecho: aviso && fechaDelHecho };
  }

  private async conSuCuenta(
    lineas: readonly LineaPlanificada[],
    cuentas: CuentasSegunElOrigen,
  ): Promise<LineaConSuCuenta[]> {
    const armador = new ArmadorDeLineas(this.dependencias.enlaces, this.dependencias.proveedores);
    const completas: LineaConSuCuenta[] = [];
    for (const linea of lineas) {
      const cuentaId = linea.cuentaId ?? (await armador.cuentaDeLinea(linea));
      completas.push({ linea: { ...linea, cuentaId }, tipo: (await cuentas.tipoDe(cuentaId))! });
    }
    return completas;
  }
}
