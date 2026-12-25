import { impuestoDeLaRegla } from './retenciones-del-evento.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RetencionDelClienteParaDestino } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { CargoParaCobrar, RetencionPorAplicar } from '../../../dominio/cobros/lineas-del-cobro.js';
import {
  CargoSinDocumentoDeLibro,
  RetencionDeOtroCargo,
  RetencionNoDisponible,
} from '../../../dominio/cobros/errores-de-cobros.js';
import {
  admiteRetencionDeSaldoInicial,
  BaseMayorQueElDocumento,
  referenciaDelSaldo,
  RetencionSinDocumentoElegido,
} from '../../../dominio/cobros/retencion-de-saldo-inicial.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { CargoNoDisponible } from '../../../dominio/errores-de-aplicaciones.js';
import { CargoDeRetencionDelLibro } from './cargo-de-retencion-del-libro.js';
import type { PeticionDeCobro, RetencionNuevaPedida } from './peticion-de-cobro.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import {
  RetencionesDeSaldosIniciales,
  type DependenciasDeRetencionesIniciales,
  type RetencionDeSaldoInicial,
} from './retenciones-de-saldos-iniciales.js';

/** Las retenciones del cobro y los avisos fiscales que hubo al revisarlas y registrarlas. */
export interface RetencionesResueltas {
  retenciones: RetencionPorAplicar[];
  avisos: string[];
}

/** Una de las ya registradas que pide el cobro. */
interface ExistentePedida {
  retencion: RetencionDelClienteParaDestino;
  cargoId: string | undefined;
  indice: number;
}

/** Una retención por informar en Libro de ventas. */
interface NuevaPlaneada {
  pedida: RetencionNuevaPedida;
  cargo: DocumentoPorCobrar;
}

/** Lo que se decidió sin escribir nada: de qué cargo es cada retención y cuánto le baja. */
export interface PlanDeRetenciones {
  existentes: RetencionPorAplicar[];
  nuevas: NuevaPlaneada[];
  /** Las que van sobre un saldo inicial, por revisar con sus cargos bloqueados. */
  iniciales: RetencionDeSaldoInicial[];
  /** Cuánto baja cada cargo, también las que aún no tienen id. */
  lineas: Array<{ cargoId: string; montoCentavos: number }>;
}

/**
 * De dónde salen las retenciones que un cobro descuenta: las que Libro de ventas ya tiene registradas y sin descontar
 * (se piden por su id) y las que se informan al cobrar (se registran allá). Cada una baja el saldo de su cargo, sin
 * dinero y una sola vez. Primero se planea (no escribe) y, con los cargos ya bloqueados, se registra.
 */
export class RetencionesDelCobro {
  private readonly iniciales: RetencionesDeSaldosIniciales;
  private readonly delLibro: CargoDeRetencionDelLibro;

  constructor(
    private readonly dependencias: DependenciasDeRetencionesIniciales & { consultas: ConsultasDeDocumentos },
  ) {
    this.iniciales = new RetencionesDeSaldosIniciales(dependencias);
    this.delLibro = new CargoDeRetencionDelLibro(dependencias.consultas);
  }

  /** @throws RetencionNoDisponible, RetencionDeOtroCargo, CargoNoDisponible, CargoSinDocumentoDeLibro y afines. */
  async planear(operador: Operador, pedido: PeticionDeCobro): Promise<PlanDeRetenciones> {
    const plan: PlanDeRetenciones = { existentes: [], nuevas: [], iniciales: [], lineas: [] };
    await this.planearTodas(operador, pedido, plan);
    return plan;
  }

  /** Con los cargos bloqueados: revisa las de saldo inicial e informa las nuevas. */
  async registrar(
    operador: Operador,
    pedido: PeticionDeCobro,
    { plan, cargos }: { plan: PlanDeRetenciones; cargos: ReadonlyMap<string, CargoParaCobrar> },
  ): Promise<RetencionesResueltas> {
    const avisos = await this.iniciales.revisar(operador, plan.iniciales, cargos);
    const retenciones = [...plan.existentes];
    for (const nueva of plan.nuevas) {
      const informada = await this.informar(operador, pedido.clienteId, nueva);
      const { cargoId, monto } = nueva.pedida;
      retenciones.push({ retencionId: informada.retencionId, cargoId, montoCentavos: aCentavos(monto) });
      avisos.push(...informada.avisos);
    }
    return { retenciones, avisos };
  }

  /** Primero las que ya dicen su cargo (así las demás se ubican en lo que les queda libre). */
  private async planearTodas(operador: Operador, pedido: PeticionDeCobro, plan: PlanDeRetenciones) {
    const existentes = await this.disponiblesDe(operador, pedido);
    for (const una of existentes.filter(({ cargoId }) => cargoId !== undefined)) {
      await this.planearExistente(pedido, plan, una);
    }
    await this.planearNuevas(pedido, plan);
    for (const una of existentes.filter(({ cargoId }) => cargoId === undefined)) {
      await this.planearExistente(pedido, plan, una);
    }
  }

  /** @throws RetencionNoDisponible */
  private async disponiblesDe(operador: Operador, pedido: PeticionDeCobro): Promise<ExistentePedida[]> {
    if (pedido.retenciones.length === 0) return [];
    const disponibles = new Map<string, RetencionDelClienteParaDestino>(
      (await this.dependencias.retenciones.delCliente(operador, pedido.clienteId)).map((r) => [r.retencionId, r]),
    );
    const vistas = new Set<string>();
    return pedido.retenciones.map(({ retencionId, cargoId }, indice) => {
      const retencion = disponibles.get(retencionId);
      if (!retencion || vistas.has(retencionId)) throw new RetencionNoDisponible(indice);
      vistas.add(retencionId);
      return { retencion, cargoId, indice };
    });
  }

  private async planearExistente(pedido: PeticionDeCobro, plan: PlanDeRetenciones, existente: ExistentePedida) {
    const { retencion, cargoId, indice } = existente;
    const { documentoId, montoCentavos, retencionId } = retencion;
    const cargo = documentoId
      ? await this.delLibro.de(pedido, { documentoId, montoCentavos, cargoId, indice, retenidas: plan.lineas })
      : await this.cargoInicial(pedido.clienteId, retencion, { indice, cargoId, plan });
    const linea = { cargoId: cargo.id, montoCentavos };
    plan.existentes.push({ retencionId, ...linea });
    plan.lineas.push(linea);
  }

  /** La que no trae documento: el usuario dice de qué saldo inicial es; nunca se empareja por el texto. */
  private async cargoInicial(
    clienteId: string,
    retencion: RetencionDelClienteParaDestino,
    { indice, cargoId, plan }: { indice: number; cargoId: string | undefined; plan: PlanDeRetenciones },
  ): Promise<DocumentoPorCobrar> {
    if (retencion.referenciaDeSaldoInicial === null) throw new RetencionDeOtroCargo(indice);
    if (cargoId === undefined) throw new RetencionSinDocumentoElegido(indice);
    const cargo = await this.dependencias.documentos.buscarPorId(cargoId, false);
    if (!cargo || cargo.clienteId !== clienteId || !admiteRetencionDeSaldoInicial(cargo)) {
      throw new RetencionDeOtroCargo(indice);
    }
    plan.iniciales.push({
      retencionId: retencion.retencionId,
      cargoId: cargo.id,
      regla: retencion.regla,
      impuesto: retencion.impuesto,
      montoCentavos: retencion.montoCentavos,
      referencia: retencion.referenciaDeSaldoInicial,
      campo: `retenciones.${indice}.cargoId`,
    });
    return cargo;
  }

  private async planearNuevas(pedido: PeticionDeCobro, plan: PlanDeRetenciones) {
    for (const [indice, pedida] of pedido.retencionesNuevas.entries()) {
      const cargo = await this.dependencias.documentos.buscarPorId(pedida.cargoId, false);
      if (!cargo || cargo.clienteId !== pedido.clienteId) throw new CargoNoDisponible(null, indice);
      const montoCentavos = aCentavos(pedida.monto);
      if (!cargo.documentoId) this.planearInicial(pedida, cargo, { indice, plan });
      plan.nuevas.push({ pedida, cargo });
      plan.lineas.push({ cargoId: cargo.id, montoCentavos });
    }
  }

  private planearInicial(
    pedida: RetencionNuevaPedida,
    cargo: DocumentoPorCobrar,
    { indice, plan }: { indice: number; plan: PlanDeRetenciones },
  ): void {
    if (!admiteRetencionDeSaldoInicial(cargo)) throw new CargoSinDocumentoDeLibro(indice);
    if (aCentavos(pedida.base) > cargo.totalCentavos) {
      throw new BaseMayorQueElDocumento(`retencionesNuevas.${indice}.base`, cargo.totalCentavos);
    }
    plan.iniciales.push({
      retencionId: null,
      cargoId: cargo.id,
      regla: pedida.regla,
      impuesto: impuestoDeLaRegla(pedida.regla),
      montoCentavos: aCentavos(pedida.monto),
      referencia: null,
      campo: `retencionesNuevas.${indice}.cargoId`,
    });
  }

  private informar(operador: Operador, clienteId: string, { pedida, cargo }: NuevaPlaneada) {
    const destino = cargo.documentoId
      ? { documentoId: cargo.documentoId }
      : { referenciaDeSaldoInicial: referenciaDelSaldo(cargo), fecha: cargo.fechaEmision };
    return this.dependencias.retenciones.informar(operador, {
      ...destino,
      clienteId,
      regla: pedida.regla,
      baseCentavos: aCentavos(pedida.base),
      montoCentavos: aCentavos(pedida.monto),
      motivo: pedida.motivo,
    });
  }
}
