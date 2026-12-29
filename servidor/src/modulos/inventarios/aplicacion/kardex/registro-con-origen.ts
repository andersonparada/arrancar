import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { EventoDominio } from '../../../core/compartido/dominio/evento-dominio.js';
import type {
  OrigenDeOrdenDeInventarios,
  RenglonDeOrdenDeInventarios,
  RespuestaDeOrdenDeInventarios,
} from '../../../core/contratos/inventarios.contratos.js';
import type { ClaseDeDocumento } from '../../dominio/documento.js';
import type { PlanDeDocumento } from '../../dominio/plan-de-documento.js';
import type { RenglonSolicitado } from '../dto/documento.dto.js';
import type { DependenciasDelKardex } from './dependencias-del-kardex.js';
import type { DatosParaEventos } from './eventos-del-kardex.js';
import { RegistradorDeDocumento } from './registrador-de-documento.js';
import { respuestaDeOrden } from './respuesta-de-orden.js';
import { ResolutorDeRenglones, type RenglonesResueltos } from './resolutor-de-renglones.js';

/** Lo que toda orden que crea un documento ligado a su origen trae. */
export interface DatosDeOrdenConOrigen {
  origen: OrigenDeOrdenDeInventarios;
  bodegaId: string;
  fecha: string;
  observaciones?: string | null;
  renglones: RenglonDeOrdenDeInventarios[];
}

interface Resultado {
  respuesta: RespuestaDeOrdenDeInventarios;
  eventos: EventoDominio[];
}

/**
 * Una orden de otro módulo que deja un documento del kardex ligado a su origen (`modulo_de_origen` y
 * `documento_de_origen_id`), **idempotente**: si el origen ya tiene un documento vigente de esa clase, lo devuelve sin
 * tocar el kardex. Cada clase dice cómo arma su plan.
 */
export abstract class RegistroConOrigen<Datos extends DatosDeOrdenConOrigen> {
  private readonly registrador: RegistradorDeDocumento;
  private readonly resolutor: ResolutorDeRenglones;

  protected constructor(
    protected readonly dependencias: DependenciasDelKardex,
    private readonly clase: ClaseDeDocumento,
  ) {
    this.registrador = new RegistradorDeDocumento(dependencias);
    this.resolutor = new ResolutorDeRenglones(dependencias.catalogos);
  }

  /** El lote del renglón; una clase que acepta lotes nuevos por su código lo sobrescribe para crearlos. */
  protected async loteDe(_operador: Operador, renglon: Datos['renglones'][number]): Promise<string | null> {
    return renglon.loteId ?? null;
  }

  /** Revisiones de la orden antes de armar el plan (referencias que deben existir); por omisión, ninguna. */
  protected async revisarOrden(_orden: Datos): Promise<void> {}

  /** Los eventos propios de la clase, además del recálculo; por omisión, ninguno. */
  protected eventosDelDocumento(_datos: DatosParaEventos): EventoDominio[] {
    return [];
  }

  /** El plan del documento, ya con los renglones pasados a la unidad base. */
  protected abstract planDe(orden: Datos, resueltos: RenglonesResueltos): PlanDeDocumento;

  /**
   * Registra el documento y responde su costo y el de cada renglón. Los candados de los artículos se toman antes de
   * buscar el documento del origen, así dos órdenes iguales a la vez no crean dos. Publica `costo_recalculado` si una
   * fecha anterior cambió el costo de salidas posteriores.
   * @throws RecursoNoEncontrado si algo de lo pedido no existe o no se ve.
   * @throws ExistenciaNegativa, MesCerrado, FechaAnteriorAlInicio, LoteObligatorio, UnidadSinConversion, DocumentoInvalido.
   */
  async ejecutar(operador: Operador, orden: Datos): Promise<RespuestaDeOrdenDeInventarios> {
    const { unidadDeTrabajo, publicadorEventos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { respuesta, eventos } = await this.registrar(operador, orden);
      await publicadorEventos.publicar(eventos);
      return respuesta;
    });
  }

  private async registrar(operador: Operador, orden: Datos): Promise<Resultado> {
    const { almacen, documentos } = this.dependencias;
    await almacen.bloquear(orden.renglones.map((renglon) => renglon.articuloId));
    const existente = await documentos.buscarPorOrigen({ clase: this.clase, ...orden.origen });
    if (existente) {
      const movimientos = await almacen.movimientosDelDocumento(existente.id);
      return { respuesta: respuestaDeOrden(existente, movimientos), eventos: [] };
    }
    return this.registrarNueva(operador, orden);
  }

  private async solicitadosDe(operador: Operador, orden: Datos): Promise<RenglonSolicitado[]> {
    const solicitados: RenglonSolicitado[] = [];
    for (const renglon of orden.renglones) {
      solicitados.push({
        lineaDeOrigenId: renglon.lineaDeOrigenId ?? null,
        articuloId: renglon.articuloId,
        loteId: await this.loteDe(operador, renglon),
        cantidad: renglon.cantidad,
        unidadId: renglon.unidadId ?? null,
        costoTotal: null,
      });
    }
    return solicitados;
  }

  private async registrarNueva(operador: Operador, orden: Datos): Promise<Resultado> {
    const solicitados = await this.solicitadosDe(operador, orden);
    await this.revisarOrden(orden);
    const resueltos = await this.resolutor.resolver(solicitados);
    const plan = this.planDe(orden, resueltos);
    const registro = await this.registrador.registrar(operador, { plan, articulos: resueltos.articulos });
    const { documento, movimientos } = registro;
    const propios = this.eventosDelDocumento({
      empresaId: operador.empresaId,
      documento,
      movimientos,
      articulos: resueltos.articulos,
    });
    return {
      respuesta: respuestaDeOrden(documento, movimientos, resueltos.articulos),
      eventos: [...propios, ...registro.eventosDeRecalculo],
    };
  }
}
