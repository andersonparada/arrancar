import { textoDelGastoSinMover, type GastoSinMover } from '../../../dominio/hechos/avisos-de-reclasificacion.js';
import {
  cargadoPorElOrigen,
  lineasDesdeElOrigen,
  type CargoVigente,
} from '../../../dominio/hechos/haber-del-origen.js';
import type { PartidaPlanificada, ReclasificacionDeGasto } from '../../../dominio/hechos/plan-de-hecho.js';
import type { Partida } from '../../../dominio/partida.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import { BuscadorDeAltaPendiente } from './buscador-de-alta-pendiente.js';
import { porAntiguedad } from './cuentas-segun-el-origen.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import { laMayor, type Hecho, type Omitida, type Resuelta } from './salida-resuelta.js';

interface Cambio {
  plan: PartidaPlanificada;
  pedido: ReclasificacionDeGasto;
  vigentes: Partida[];
}

const suma = (cargos: readonly CargoVigente[]) => cargos.reduce((total, { centavos }) => total + centavos, 0);

/**
 * Mueve el gasto que un soporte o un acta reclasifica (CT-ORI-m, H1 y H4): desde las cuentas que de verdad lo cargaron y
 * solo lo que está en la contabilidad del año en que cae el cambio. Lo de otro año no se mueve y queda el aviso.
 */
export class ReclasificadorDelGasto {
  private readonly altaPendiente: BuscadorDeAltaPendiente;

  constructor(private readonly dependencias: DependenciasDeHechos) {
    this.altaPendiente = new BuscadorDeAltaPendiente(dependencias);
  }

  async completar(plan: PartidaPlanificada, hecho: Hecho): Promise<Resuelta> {
    const pedido = plan.haberDelOrigen!;
    const todas = await this.dependencias.origenes.vigentesDe(plan.origen);
    const vigentes = porAntiguedad(todas.filter((partida) => !partida.instantanea().deLoRecogido));
    if (vigentes.length === 0) return this.sinPartidaDelOrigen({ plan, pedido, vigentes }, hecho);
    const cargos = cargadoPorElOrigen(
      vigentes.map(({ ejercicio, lineas }) => ({ ejercicio, lineas })),
      pedido.marca,
    );
    return this.mover({ plan, pedido, vigentes }, cargos);
  }

  /** Si el alta todavía no se contabiliza, el generador hace esperar; si no la hay, solo queda el aviso. */
  private async sinPartidaDelOrigen({ plan, pedido }: Cambio, { contexto }: Hecho): Promise<Resuelta> {
    if (await this.altaPendiente.existe(plan.origen, contexto)) return { partida: plan };
    const quedoEn = Number(pedido.fechaDelOrigen.slice(0, 4));
    if (quedoEn >= Number(plan.fechaDelHecho.slice(0, 4))) return { omitida: 'sin_partida' };
    return this.omitidaConAviso(plan, { pedido, quedoEn, sinMoverCentavos: null });
  }

  private async mover({ plan, pedido, vigentes }: Cambio, cargos: CargoVigente[]): Promise<Resuelta> {
    const primera = cargos.length > 0 ? this.fechaDeLosCargos(vigentes, cargos) : plan.fechaDelHecho;
    const ejercicio = await this.ejercicioDe(laMayor(plan.fechaDelHecho, primera));
    if (cargos.length === 0) return this.sinCargos({ plan, pedido, vigentes }, ejercicio);
    const delAnio = cargos.filter((cargo) => cargo.ejercicio === ejercicio);
    const deOtros = cargos.filter((cargo) => cargo.ejercicio !== ejercicio);
    const monto = plan.lineas.find(({ debe }) => debe > 0)!.debe;
    const movido = Math.min(monto, suma(delAnio));
    const sinMover = Math.min(monto - movido, suma(deOtros));
    const lineas = delAnio.length > 0 ? await this.lineasDe(plan, delAnio) : [];
    const completa = { ...plan, noAntesDe: primera, lineas };
    if (sinMover === 0) return lineas.length > 0 ? { partida: completa } : { omitida: 'sin_partida' };
    const quedoEn = Math.min(...deOtros.map((cargo) => cargo.ejercicio));
    const aviso = { pedido, quedoEn, sinMoverCentavos: sinMover, movidoCentavos: movido };
    if (lineas.length === 0) return this.omitidaConAviso(plan, aviso);
    const detalle = this.textoDe(plan, { ...aviso, caeriaEn: ejercicio });
    return { partida: { ...completa, aviso: pedido.avisoDeEjercicioAnterior }, detalle };
  }

  /** El soporte anterior se movió con una partida escrita: si el origen es de otro año, aviso sin monto. */
  private async sinCargos({ plan, pedido, vigentes }: Cambio, ejercicio: number): Promise<Resuelta> {
    const quedoEn = Math.min(...vigentes.map((partida) => partida.ejercicio));
    if (quedoEn >= ejercicio) return { omitida: 'sin_partida' };
    return this.omitidaConAviso(plan, { pedido, quedoEn, sinMoverCentavos: null });
  }

  private fechaDeLosCargos(vigentes: readonly Partida[], cargos: readonly CargoVigente[]): string {
    const conCargo = new Set(cargos.map(({ ejercicio }) => ejercicio));
    return vigentes.find(({ ejercicio }) => conCargo.has(ejercicio))!.fecha;
  }

  private async lineasDe(plan: PartidaPlanificada, cargos: readonly CargoVigente[]) {
    const { enlaces, proveedores } = this.dependencias;
    const destino = await new ArmadorDeLineas(enlaces, proveedores).cuentaDeLinea(
      plan.lineas.find(({ debe }) => debe > 0)!,
    );
    return lineasDesdeElOrigen(plan.lineas, { cargos, destino });
  }

  private async omitidaConAviso(
    plan: PartidaPlanificada,
    datos: Pick<GastoSinMover, 'quedoEn' | 'sinMoverCentavos'> & { pedido: ReclasificacionDeGasto },
  ): Promise<Omitida> {
    const fechaDelHecho = await this.dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
    const caeriaEn = Number(fechaDelHecho.slice(0, 4));
    const detalle = this.textoDe(plan, { ...datos, movidoCentavos: 0, caeriaEn });
    return { omitida: 'sin_partida', aviso: datos.pedido.avisoDeEjercicioAnterior, detalle, fechaDelHecho };
  }

  private textoDe(
    { fechaDelHecho }: PartidaPlanificada,
    { pedido, ...datos }: Omit<GastoSinMover, 'aviso' | 'fecha'> & { pedido: ReclasificacionDeGasto },
  ): string {
    return textoDelGastoSinMover({ ...datos, aviso: pedido.avisoDeEjercicioAnterior, fecha: fechaDelHecho });
  }

  private async ejercicioDe(fecha: string): Promise<number> {
    return Number((await this.dependencias.calendario.primerDiaAbierto(fecha)).slice(0, 4));
  }
}
