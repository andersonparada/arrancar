import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  planDeCostoAdicional,
  type EntradaElegida,
  type EntradaPesable,
  type OrigenDeCostoAdicional,
} from '../../../dominio/costo-adicional.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { FleteAnteriorAlInicio } from '../../../dominio/errores-de-notas.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import {
  esCompraAnterior,
  exigirCapacidadDeLinea,
  exigirRecibible,
  type LineaDeCompra,
} from '../../../dominio/linea-de-compra.js';
import type { SolicitudDeCostoAdicional } from '../../dto/costo-adicional.dto.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import { EmisorDeCostos } from '../../kardex/emisor-de-costos.js';
import { eventoDeCostoAjustado } from '../../kardex/eventos-de-recepciones.js';
import { RegistradorDeDocumento } from '../../kardex/registrador-de-documento.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import { avisosDeObra } from '../recepciones/aviso-de-obra.js';
import type { DependenciasDeRecepciones } from '../recepciones/dependencias-de-recepciones.js';

type Hecho = Parameters<typeof eventoDeCostoAjustado>[0];

interface DatosAPublicar {
  registro: Awaited<ReturnType<RegistradorDeDocumento['registrar']>>;
  articulos: Hecho['articulos'];
  lineasDeCompra: Hecho['lineasDeCompra'];
}

export const AVISO_DE_FLETE_SOBRE_SALDOS = 'Confirme que el saldo inicial no traía ya este flete.';

export class RegistrarCostoAdicional {
  private readonly registrador: RegistradorDeDocumento;

  constructor(private readonly dependencias: DependenciasDeRecepciones) {
    this.registrador = new RegistradorDeDocumento(dependencias);
  }

  /**
   * Un gasto que llega después de la recepción (flete, DAI, seguro) sube el costo de las entradas elegidas, también de
   * renglones de saldo inicial si se facturó desde el inicio de la empresa (INV-5e, con aviso) (§6.3, §7.5):
   * el monto se reparte entre ellas por su valor, cantidad, peso o a mano, y el motor decide cuánto absorbe la
   * existencia (sube el valor del artículo) y cuánto va a resultados (lo que ya salió). Nace de una línea de factura del
   * libro (que queda aplicada por ese monto) o de un soporte escrito. No tiene bodega ni mueve existencias. Publica
   * `costo_ajustado`.
   * @throws RecursoNoEncontrado si una entrada no existe, no es de una recepción vigente o no se ve su bodega.
   * @throws LineaNoRecibible, LineaDescartada si la línea no se puede aplicar; LineaSobrerrecibida si el monto pasa de lo
   *   que falta de la línea.
   * @throws FleteAnteriorAlInicio si la factura del gasto es anterior al inicio y va al saldo inicial.
   * @throws DocumentoInvalido si el monto, la base, el peso, las partes o la fecha no cumplen.
   */
  async ejecutar(
    operador: Operador,
    solicitud: SolicitudDeCostoAdicional,
    vista: VistaDelKardex,
  ): Promise<DocumentoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const { plan, articulos, lineasDeCompra, sobreSaldos } = await this.planear(solicitud);
      if (sobreSaldos) await this.exigirFleteDesdeElInicio(operador, lineasDeCompra);
      const registro = await this.registrador.registrar(operador, { plan, articulos });
      const avisos = await this.publicar(operador, { registro, articulos, lineasDeCompra });
      const deSaldos = sobreSaldos ? [AVISO_DE_FLETE_SOBRE_SALDOS] : [];
      return { ...(await consultas.documento(registro.documento.id)), avisos: [...deSaldos, ...avisos] };
    });
    return documentoSegunLaVista(dto, vista);
  }

  /** Publica `costo_ajustado` y lo del recálculo. @returns lo que quien registra debe saber. */
  private async publicar(operador: Operador, datos: DatosAPublicar): Promise<string[]> {
    const { registro, articulos, lineasDeCompra } = datos;
    const { documento, movimientos } = registro;
    const desglose = await new EmisorDeCostos(this.dependencias).ajuste(operador, {
      documentoId: documento.id,
      fecha: documento.fecha,
      movimientos,
    });
    const hecho = { empresaId: operador.empresaId, documento, movimientos, articulos, lineasDeCompra };
    await this.dependencias.publicadorEventos.publicar([
      eventoDeCostoAjustado(hecho, desglose),
      ...registro.eventosDeRecalculo,
    ]);
    return avisosDeObra(this.dependencias, operador, { registro: 'costo', desglose });
  }

  private async planear(solicitud: SolicitudDeCostoAdicional) {
    const { lineas, almacen, catalogos } = this.dependencias;
    const montoCentavos = aCentavosEnteros(solicitud.monto);
    if (solicitud.lineaId) await lineas.bloquear([solicitud.lineaId]);
    const ids = solicitud.entradas.map((entrada) => entrada.movimientoDeEntradaId);
    await almacen.bloquear((await this.entradas(ids)).map((entrada) => entrada.articuloId));
    const entradas = await this.entradas(ids);
    const { origen, linea } = await this.origen(solicitud, montoCentavos);
    const articulos = new Map(
      (await catalogos.articulos([...new Set(entradas.map((entrada) => entrada.articuloId))])).map((a) => [a.id, a]),
    );
    const plan = planDeCostoAdicional({
      fecha: solicitud.fecha,
      origen,
      montoCentavos,
      base: solicitud.base,
      observaciones: solicitud.observaciones,
      entradas: this.elegidas(solicitud, entradas),
    });
    const sobreSaldos = entradas.some((entrada) => entrada.deSaldoInicial);
    return { plan, articulos, sobreSaldos, lineasDeCompra: new Map(linea ? [[linea.lineaId, linea]] : []) };
  }

  /** Un flete facturado antes del inicio ya venía en el costo del saldo inicial. */
  private async exigirFleteDesdeElInicio(operador: Operador, lineas: ReadonlyMap<string, LineaDeCompra>) {
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    if ([...lineas.values()].some((linea) => esCompraAnterior(linea, fechaDeInicio))) throw new FleteAnteriorAlInicio();
  }

  /** Las entradas pedidas (cada una una vez): si falta alguna, la solicitud no se puede armar. */
  private async entradas(ids: readonly string[]): Promise<EntradaPesable[]> {
    const unicos = [...new Set(ids)];
    const entradas = await this.dependencias.recepciones.entradasDeRecepciones(unicos);
    if (entradas.length !== unicos.length) throw new RecursoNoEncontrado('La entrada');
    return entradas;
  }

  private elegidas(solicitud: SolicitudDeCostoAdicional, entradas: readonly EntradaPesable[]): EntradaElegida[] {
    const porId = new Map(entradas.map((entrada) => [entrada.movimientoId, entrada]));
    return solicitud.entradas.map(({ movimientoDeEntradaId, parte }) => ({
      entrada: porId.get(movimientoDeEntradaId)!,
      parteManual: parte === null ? null : aCentavosEnteros(parte),
    }));
  }

  private async origen(
    solicitud: SolicitudDeCostoAdicional,
    monto: bigint,
  ): Promise<{ origen: OrigenDeCostoAdicional; linea?: LineaDeCompra }> {
    if (!solicitud.lineaId) return { origen: { tipo: 'soporte', soporte: solicitud.soporte ?? '' } };
    const [linea] = await this.dependencias.lineas.buscar([solicitud.lineaId]);
    if (!linea) throw new LineaNoRecibible();
    exigirRecibible(linea);
    exigirCapacidadDeLinea(linea, monto);
    const origen = { tipo: 'linea', documentoDeCompraId: linea.documentoId, lineaDeCompraId: linea.lineaId } as const;
    return { origen, linea };
  }
}
