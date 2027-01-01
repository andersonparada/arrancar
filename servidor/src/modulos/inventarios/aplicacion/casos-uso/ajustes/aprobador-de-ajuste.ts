import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { OrigenDelDocumento, PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import { CAUSA_DE_MERMA } from '../../../dominio/ajuste.js';
import { MermaCambio } from '../../../dominio/errores-de-merma.js';
import { avisosDeMerma, mermaDeLasLineas } from '../../../dominio/merma.js';
import { avisosAlAprobar } from '../../../dominio/regla-de-iva.js';
import { conSoporteDeLaLinea } from '../../../dominio/soporte-de-faltante.js';
import { MetodoDeLaEmpresa } from '../../kardex/metodo-de-la-empresa.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { ArmadorDeRenglonesDeAjuste, comoEscrita, type RenglonArmado } from './armador-de-renglones-de-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';
import { eventoDeAjusteAprobado, type DatosDelEventoDeAjuste } from './evento-de-ajuste.js';
import { ResolutorDeLineasDeAjuste } from './resolutor-de-lineas-de-ajuste.js';

const magnitud = (valor: bigint): bigint => (valor < 0n ? -valor : valor);

/** Lo que trae un ajuste que ordena otro módulo al anular su venta (VCJ-4j): ya nació aprobado por quien autorizó. */
export interface AprobacionPorOrden {
  aprobadoPor: string;
  origen: OrigenDelDocumento;
  documentoRelacionadoId: string;
  /** Con qué documento del otro módulo se le reconoce («Venta CV-000123»): queda en la auditoría. */
  referencia: string;
}

/** Lo que acompaña a una aprobación: la orden de otro módulo o el motivo del dueño que aprueba lo suyo. */
export interface DatosDeLaAprobacion {
  orden?: AprobacionPorOrden | undefined;
  motivo?: string | undefined;
  porElDueno?: boolean | undefined;
}

const vinculosDeLaOrden = (orden?: AprobacionPorOrden) => ({
  moduloDeOrigen: orden?.origen.modulo ?? null,
  documentoDeOrigenId: orden?.origen.documentoId ?? null,
  documentoRelacionadoId: orden?.documentoRelacionadoId ?? null,
});

function planDelAjuste(
  ajuste: AjusteGuardado,
  armados: readonly RenglonArmado[],
  orden?: AprobacionPorOrden,
): PlanDeDocumento {
  return {
    ...vinculosDeLaOrden(orden),
    clase: 'ajuste',
    fecha: ajuste.fecha,
    bodegaId: ajuste.bodegaId,
    causa: null,
    destino: null,
    conceptoDeGastoId: null,
    localidadId: null,
    departamentoId: null,
    activoFijoId: null,
    entregadoA: null,
    soporte: null,
    observaciones: ajuste.observaciones,
    requiereFactura: armados.some((armado) => armado.requiereFactura),
    ajusteId: ajuste.id,
    renglones: armados.map((armado) => armado.renglon),
    avisos: [],
  };
}

/** Los faltantes avisan por su causa y su soporte; la merma normal, por su artículo. */
function avisosDelAjusteAprobado(
  regimenDeIva: string | null,
  lineas: AjusteGuardado['lineas'],
  perecedero: (articuloId: string) => boolean,
): string[] {
  const faltantes = lineas.flatMap((linea) => {
    const conSoporte = conSoporteDeLaLinea(linea);
    return conSoporte === null ? [] : [{ causa: linea.causa, conSoporte, articuloId: linea.articuloId }];
  });
  const mermas = faltantes
    .filter((linea) => linea.causa === CAUSA_DE_MERMA)
    .map((linea) => ({ perecedero: perecedero(linea.articuloId), conSoporte: linea.conSoporte }));
  const otros = faltantes.filter((linea) => linea.causa !== CAUSA_DE_MERMA);
  return [...avisosAlAprobar(regimenDeIva, otros), ...avisosDeMerma(regimenDeIva, mermas)];
}

/** Lo que dejó aprobar un ajuste: su documento del kardex y los eventos por publicar tras confirmar. */
export interface AjusteAprobadoEnElKardex {
  eventos: EventoDominio[];
  avisos: string[];
}

/**
 * Aprueba un ajuste dentro de la unidad de trabajo de quien llama (§6.9): crea su documento `ajuste` con los
 * faltantes al costo del método y los sobrantes al costo de V-5 (o, en un error de registro, al de la salida que
 * corrige), copia a cada línea su costo y su marca de factura, y deja la auditoría con cómo estaba. Lo comparten
 * `AprobarAjuste` y `RegistrarAjuste` cuando la empresa no pide aprobación.
 */
export class AprobadorDeAjuste {
  private readonly registrador: RegistradorDeDocumento;
  private readonly armador: ArmadorDeRenglonesDeAjuste;
  private readonly resolutor: ResolutorDeLineasDeAjuste;
  private readonly metodo: MetodoDeLaEmpresa;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.armador = new ArmadorDeRenglonesDeAjuste(dependencias);
    this.resolutor = new ResolutorDeLineasDeAjuste(dependencias);
    this.metodo = new MetodoDeLaEmpresa(dependencias);
  }

  /**
   * @throws MesCerrado, FechaAnteriorAlInicio, ExistenciaNegativa, CostoManualRequerido y los errores de registro
   * (`ErrorDeRegistro…`) si algo cambió desde que se registró.
   */
  async aprobar(
    operador: Operador,
    ajuste: AjusteGuardado,
    { orden, motivo, porElDueno }: DatosDeLaAprobacion = {},
  ): Promise<AjusteAprobadoEnElKardex> {
    const { almacen, consultasDeAjustes } = this.dependencias;
    await almacen.bloquear(ajuste.lineas.map((linea) => linea.articuloId));
    await this.exigirMermaVigente(ajuste);
    const anterior = await consultasDeAjustes.obtener(ajuste.id);
    const { armados, articulos, avisos } = await this.prepararRenglones(operador, ajuste);
    const plan = planDelAjuste(ajuste, armados, orden);
    const registro = await this.registrador.registrar(operador, { plan, articulos });
    await this.completarLineas(armados, registro);
    await this.dejarAprobado(operador, { ajuste, anterior, orden, motivo, porElDueno });
    const evento = await this.eventoDe(operador, { ajuste, armados, articulos, registro });
    return { eventos: [evento, ...registro.eventosDeRecalculo], avisos };
  }

  /** Con los artículos tomados: lo vendido o el dictamen pudo cambiar desde el cierre del conteo. */
  private async exigirMermaVigente(ajuste: AjusteGuardado): Promise<void> {
    const separada = mermaDeLasLineas(ajuste.lineas);
    if (separada.size === 0) return;
    const hoy = await this.dependencias.mermas.alAprobar(ajuste.id, ajuste.fecha);
    const sobra = [...separada].some(([articulo, cantidad]) => cantidad > (hoy?.permitido.get(articulo) ?? 0n));
    if (sobra) throw new MermaCambio();
  }

  private async eventoDe(
    operador: Operador,
    datos: {
      ajuste: AjusteGuardado;
      armados: readonly RenglonArmado[];
      articulos: DatosDelEventoDeAjuste['articulos'];
      registro: ResultadoDeRegistro;
    },
  ) {
    const { ajuste, armados, articulos, registro } = datos;
    const { destinoDelSobrante } = await this.dependencias.politica.paraEmpresa(operador);
    const movimientos = registro.nuevos.map((nuevo) => registro.movimientos.find((m) => m.id === nuevo.id)!);
    const { documento } = registro;
    const empresaId = operador.empresaId;
    return eventoDeAjusteAprobado({
      empresaId,
      documento,
      movimientos,
      articulos,
      armados,
      ajuste,
      destinoDelSobrante,
    });
  }

  /** Revisa de nuevo las correcciones (algo pudo cambiar) y arma los renglones con su costo y sus avisos de IVA. */
  private async prepararRenglones(operador: Operador, ajuste: AjusteGuardado) {
    const { catalogos, fiscal } = this.dependencias;
    await this.resolutor.revisarCorrecciones(ajuste.lineas.map(comoEscrita), ajuste.bodegaId);
    const metodo = await this.metodo.usarParaMover(operador, ajuste.fecha);
    const regimenDeIva = await fiscal.regimenDeIvaEn(ajuste.fecha);
    const articulos = new Map(
      (await catalogos.articulos(ajuste.lineas.map((linea) => linea.articuloId))).map((a) => [a.id, a]),
    );
    const perecedero = (articuloId: string) => articulos.get(articuloId)?.esPerecedero ?? false;
    const pedido = { fecha: ajuste.fecha, lineas: ajuste.lineas, metodo, regimenDeIva, perecedero };
    const armados = await this.armador.armar(pedido);
    return { armados, articulos, avisos: avisosDelAjusteAprobado(regimenDeIva, ajuste.lineas, perecedero) };
  }

  /** El costo que el motor le dio a cada movimiento (el de una salida lo calcula al recorrer el kardex) pasa a su línea. */
  private async completarLineas(armados: readonly RenglonArmado[], registro: ResultadoDeRegistro): Promise<void> {
    for (const [indice, armado] of armados.entries()) {
      const final = registro.movimientos.find((m) => m.id === registro.nuevos[indice]!.id)!;
      await this.dependencias.ajustes.completarLinea(armado.linea.id, {
        costoTotal: magnitud(final.costoTotal),
        requiereFactura: armado.requiereFactura,
        conSoporte: conSoporteDeLaLinea(armado.linea),
        movimientoId: final.id,
        ...(armado.ivaPorConfirmar && { ivaPorConfirmar: true }),
        origenConSoporte: armado.salidaCorregida?.conSoporte ?? null,
      });
    }
  }

  /** El que nació aprobado no se vuelve a aprobar; su auditoría dice quién autorizó y por qué venta. */
  private async dejarAprobado(
    operador: Operador,
    datos: DatosDeLaAprobacion & { ajuste: AjusteGuardado; anterior: object },
  ): Promise<void> {
    const { ajustes, auditoria } = this.dependencias;
    const { ajuste, anterior, orden, motivo, porElDueno } = datos;
    const aprobacion = { usuarioId: operador.usuarioId, ahora: new Date(), porElDueno };
    if (!ajuste.aprobacion) await ajustes.aprobar(ajuste.id, aprobacion);
    await auditoria.registrar({
      recurso: RECURSO_DE_AJUSTES,
      registroId: ajuste.id,
      accion: 'autorizar',
      ...(motivo ? { motivo } : {}),
      anterior: orden ? { ...anterior, autorizadoPor: orden.aprobadoPor, referencia: orden.referencia } : anterior,
    });
  }
}
