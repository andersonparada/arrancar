import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../../core/compartido/dominio/evento-dominio.js';
import type { PlanDeDocumento } from '../../../dominio/plan-de-documento.js';
import { avisosAlAprobar } from '../../../dominio/regla-de-iva.js';
import { conSoporteDeLaLinea } from '../../../dominio/soporte-de-faltante.js';
import { MetodoDeLaEmpresa } from '../../kardex/metodo-de-la-empresa.js';
import { RegistradorDeDocumento, type ResultadoDeRegistro } from '../../kardex/registrador-de-documento.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { ArmadorDeRenglonesDeAjuste, comoEscrita, type RenglonArmado } from './armador-de-renglones-de-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';
import { eventoDeAjusteAprobado } from './evento-de-ajuste.js';
import { ResolutorDeLineasDeAjuste } from './resolutor-de-lineas-de-ajuste.js';

const magnitud = (valor: bigint): bigint => (valor < 0n ? -valor : valor);

function planDelAjuste(ajuste: AjusteGuardado, armados: readonly RenglonArmado[]): PlanDeDocumento {
  return {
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
  async aprobar(operador: Operador, ajuste: AjusteGuardado): Promise<AjusteAprobadoEnElKardex> {
    const { almacen, consultasDeAjustes, politica } = this.dependencias;
    await almacen.bloquear(ajuste.lineas.map((linea) => linea.articuloId));
    const anterior = await consultasDeAjustes.obtener(ajuste.id);
    const { armados, articulos, avisos } = await this.prepararRenglones(operador, ajuste);
    const registro = await this.registrador.registrar(operador, { plan: planDelAjuste(ajuste, armados), articulos });
    await this.completarLineas(armados, registro);
    await this.dejarAprobado(operador, { ajuste, anterior });
    const { destinoDelSobrante } = await politica.paraEmpresa(operador);
    const movimientos = registro.nuevos.map((nuevo) => registro.movimientos.find((m) => m.id === nuevo.id)!);
    const empresaId = operador.empresaId;
    const documento = registro.documento;
    const evento = eventoDeAjusteAprobado({
      empresaId,
      documento,
      movimientos,
      articulos,
      armados,
      ajuste,
      destinoDelSobrante,
    });
    return { eventos: [evento, ...registro.eventosDeRecalculo], avisos };
  }

  /** Revisa de nuevo las correcciones (algo pudo cambiar) y arma los renglones con su costo y sus avisos de IVA. */
  private async prepararRenglones(operador: Operador, ajuste: AjusteGuardado) {
    const { catalogos, fiscal } = this.dependencias;
    await this.resolutor.revisarCorrecciones(ajuste.lineas.map(comoEscrita), ajuste.bodegaId);
    const metodo = await this.metodo.usarParaMover(operador, ajuste.fecha);
    const regimenDeIva = await fiscal.regimenDeIvaEn(ajuste.fecha);
    const armados = await this.armador.armar({ fecha: ajuste.fecha, lineas: ajuste.lineas, metodo, regimenDeIva });
    const articulos = new Map(
      (await catalogos.articulos(ajuste.lineas.map((linea) => linea.articuloId))).map((a) => [a.id, a]),
    );
    const faltantes = ajuste.lineas.flatMap((linea) => {
      const conSoporte = conSoporteDeLaLinea(linea);
      return conSoporte === null ? [] : [{ causa: linea.causa, conSoporte }];
    });
    return { armados, articulos, avisos: avisosAlAprobar(regimenDeIva, faltantes) };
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
        origenConSoporte: armado.salidaCorregida?.conSoporte ?? null,
      });
    }
  }

  private async dejarAprobado(operador: Operador, datos: { ajuste: AjusteGuardado; anterior: unknown }): Promise<void> {
    const { ajustes, auditoria } = this.dependencias;
    await ajustes.aprobar(datos.ajuste.id, { usuarioId: operador.usuarioId, ahora: new Date() });
    await auditoria.registrar({
      recurso: RECURSO_DE_AJUSTES,
      registroId: datos.ajuste.id,
      accion: 'autorizar',
      anterior: datos.anterior,
    });
  }
}
