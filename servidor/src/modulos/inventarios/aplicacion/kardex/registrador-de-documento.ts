import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import type { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import type { CausaDeRecalculo } from '../../dominio/costeo/recalculo.js';
import type { MetodoDeCosteo } from '../../dominio/costeo/tipos.js';
import {
  DocumentoInvalido,
  ElementoInactivo,
  FechaAnteriorAlInicio,
  MesCerrado,
} from '../../dominio/errores-de-kardex.js';
import { exigirQueAdmitaEntradas } from '../../dominio/lleva-existencia.js';
import type { PlanDeDocumento } from '../../dominio/plan-de-documento.js';
import type { ArticuloParaMovimiento } from '../puertos/catalogos-del-kardex.js';
import type { DocumentoGuardado } from '../puertos/repositorio-de-documentos.js';
import type { DependenciasDelKardex } from './dependencias-del-kardex.js';
import { EmisorDeCostos } from './emisor-de-costos.js';
import { MetodoDeLaEmpresa } from './metodo-de-la-empresa.js';
import { cambiosDeExistencia, nuevoMovimiento } from './movimientos-del-plan.js';
import { RecalculadorDeArticulo } from './recalculador-de-articulo.js';

export interface PedidoDeRegistro {
  plan: PlanDeDocumento;
  articulos: ReadonlyMap<string, ArticuloParaMovimiento>;
  /** Un documento vigente que ya existe y recibe los renglones del plan (el saldo inicial de una bodega). */
  documento?: DocumentoGuardado | null;
  /** Por qué se recalcula el costo; por omisión, un registro con fecha anterior. */
  causa?: CausaDeRecalculo;
  /** Los movimientos que la misma operación acaba de quitar (un saldo inicial corregido). */
  quitados?: readonly MovimientoDelKardex[];
}

/** Lo que dejó el registro: el documento, sus movimientos ya costeados y los eventos por publicar tras confirmar. */
export interface ResultadoDeRegistro {
  documento: DocumentoGuardado;
  movimientos: MovimientoDelKardex[];
  /** Solo los que este registro agregó (en un documento que ya existía, no están todos los renglones). */
  nuevos: MovimientoDelKardex[];
  eventosDeRecalculo: EventoDominio[];
}

/** A qué otros documentos se liga el nuevo; lo que el plan no dice queda en nulo. */
function vinculosDelPlan(plan: Omit<PlanDeDocumento, 'renglones' | 'avisos'>) {
  return {
    documentoDeCompraId: plan.documentoDeCompraId ?? null,
    documentoRelacionadoId: plan.documentoRelacionadoId ?? null,
    bodegaDeDestinoId: plan.bodegaDeDestinoId ?? null,
    estadoDeTraslado: plan.estadoDeTraslado ?? null,
    ajusteId: plan.ajusteId ?? null,
    moduloDeOrigen: plan.moduloDeOrigen ?? null,
    documentoDeOrigenId: plan.documentoDeOrigenId ?? null,
  };
}

export const periodoDe = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

/**
 * Guarda un documento nuevo en el kardex (§6): toma los candados, revisa la fecha y la bodega, numera el documento,
 * guarda sus movimientos, recalcula el costo de cada artículo y mueve las existencias. Corre **dentro** de la unidad de
 * trabajo del caso de uso: si algo falla (por ejemplo, una existencia negativa) no queda nada.
 */
export class RegistradorDeDocumento {
  private readonly metodo: MetodoDeLaEmpresa;
  private readonly recalculador: RecalculadorDeArticulo;
  private readonly emisor: EmisorDeCostos;

  constructor(private readonly dependencias: DependenciasDelKardex) {
    this.metodo = new MetodoDeLaEmpresa(dependencias);
    this.recalculador = new RecalculadorDeArticulo(dependencias.almacen, dependencias.metodos);
    this.emisor = new EmisorDeCostos(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado si la bodega no existe o el usuario no la ve.
   * @throws ElementoInactivo si la bodega está inactiva.
   * @throws DocumentoInvalido si la fecha es futura.
   * @throws FechaAnteriorAlInicio si es anterior al inicio de la empresa.
   * @throws BodegaEnConteo si la bodega está en un inventario físico que la bloquea.
   * @throws MesCerrado si el mes ya se cerró.
   * @throws ExistenciaNegativa si alguna existencia quedaría negativa en alguna fecha.
   */
  async registrar(operador: Operador, pedido: PedidoDeRegistro): Promise<ResultadoDeRegistro> {
    const { plan, documento: existente, causa } = pedido;
    const { almacen } = this.dependencias;
    await almacen.bloquear(plan.renglones.map((renglon) => renglon.articuloId));
    // Corregir un saldo inicial vuelve a escribir lo que ya había entrado.
    if (!pedido.quitados) exigirQueAdmitaEntradas(plan.clase, plan.renglones, pedido.articulos);
    if (plan.bodegaId) await this.revisarBodega(plan.bodegaId);
    await this.revisarFecha(operador, plan);
    const metodo = await this.metodo.usarParaMover(operador, plan.fecha);
    const documento = existente ?? (await this.guardarDocumento(plan));
    const nuevos = await almacen.agregarMovimientos(plan.renglones.map((r) => nuevoMovimiento(documento, r)));
    const { quitados } = pedido;
    const eventos = await this.recalcularArticulos({ operador, documento, nuevos, metodo, causa, quitados });
    await this.dependencias.existencias.mover(cambiosDeExistencia(documento, plan.renglones));
    const movimientos = await almacen.movimientosDelDocumento(documento.id);
    return { documento, movimientos, nuevos, eventosDeRecalculo: eventos };
  }

  /**
   * Un documento que todavía no mueve el kardex (un «Me llegó» al que le falta el precio): revisa la bodega y la fecha
   * igual que `registrar`, lo numera y lo guarda sin movimientos.
   */
  async anotar(operador: Operador, plan: PlanDeDocumento): Promise<DocumentoGuardado> {
    if (plan.bodegaId) await this.revisarBodega(plan.bodegaId);
    await this.revisarFecha(operador, plan);
    return this.guardarDocumento(plan);
  }

  private async revisarBodega(bodegaId: string): Promise<void> {
    const bodega = await this.dependencias.catalogos.bodega(bodegaId);
    if (!bodega) throw new RecursoNoEncontrado('La bodega');
    if (!bodega.activo) throw new ElementoInactivo(`La bodega ${bodega.nombre}`);
    await this.dependencias.conteoEnCurso.exigirLibre(bodegaId);
  }

  /** El saldo inicial lleva el día anterior al inicio de la empresa: es lo único que puede ir antes de ella. */
  private async revisarFecha(operador: Operador, { fecha, clase }: PlanDeDocumento): Promise<void> {
    const { reloj, cargaInicial, cierres } = this.dependencias;
    if (fecha > (await reloj.hoy(operador))) throw new DocumentoInvalido('La fecha no puede ser futura.');
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    if (fechaDeInicio && fecha < fechaDeInicio && clase !== 'saldo_inicial')
      throw new FechaAnteriorAlInicio(fechaDeInicio);
    if (await cierres.estaCerrado(periodoDe(fecha))) throw new MesCerrado(periodoDe(fecha));
  }

  private async guardarDocumento(plan: PlanDeDocumento): Promise<DocumentoGuardado> {
    const { correlativos, documentos } = this.dependencias;
    const { numero } = await correlativos.siguiente(`inventarios.${plan.clase}`, plan.fecha);
    const { renglones, avisos, ...datos } = plan;
    const documento: DocumentoGuardado = {
      ...datos,
      ...vinculosDelPlan(datos),
      id: randomUUID(),
      numero,
      requiereFactura: datos.requiereFactura ?? false,
      serieFel: null,
      numeroFel: null,
      autorizacionFel: null,
      estado: 'vigente',
    };
    await documentos.agregar(documento);
    return documento;
  }

  /** Cada artículo se recalcula una vez, en orden por id; los eventos de lo que cambió salen después de confirmar. */
  private async recalcularArticulos(datos: {
    operador: Operador;
    documento: DocumentoGuardado;
    nuevos: readonly MovimientoDelKardex[];
    metodo: MetodoDeCosteo;
    causa?: CausaDeRecalculo;
    quitados?: readonly MovimientoDelKardex[];
  }): Promise<EventoDominio[]> {
    const { operador, documento, nuevos, metodo, causa = 'registro_con_fecha_anterior', quitados } = datos;
    const movimientosNuevos = new Set(nuevos.map((m) => m.id));
    const eventos: EventoDominio[] = [];
    for (const articuloId of [...new Set(nuevos.map((m) => m.articuloId))].sort()) {
      const { id: documentoId, fecha, ajusteId: ajustePropio } = documento;
      const pedido = { articuloId, metodo, causa, documentoCausaId: documentoId, movimientosNuevos, ajustePropio };
      const revisarCambios = this.dependencias.guardiaDeCierres?.(operador);
      const cambios = await this.recalculador.recalcular({ ...pedido, movimientosQuitados: quitados, revisarCambios });
      const evento = await this.emisor.recalculo(operador, { causa, documentoId, fecha, cambios });
      if (evento) eventos.push(evento);
    }
    return eventos;
  }
}
