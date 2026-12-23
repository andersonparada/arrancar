import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { Aplicacion, AplicacionId } from '../dominio/aplicacion.js';
import type { Ciclo } from '../dominio/ciclo.js';
import { CiclosEnMemoria } from './dobles-de-labores.js';
import type { AplicacionDto } from '../aplicacion/dto/aplicacion.dto.js';
import type {
  AjusteAVariacion,
  AjusteDeRecalculo,
  ConsultasDeAplicaciones,
  InsumoParaAplicar,
  InventarioParaAplicar,
  LaborParaAplicar,
  PedidoDeRecalculos,
  RecalculoHecho,
  RecalculoPorRegistrar,
  RecalculosDeInsumos,
  ReferenciasDeAplicaciones,
  RepositorioDeAplicaciones,
  SalidaHecha,
  SalidaPedida,
} from '../aplicacion/puertos/aplicaciones.js';

function aDto(aplicacion: Aplicacion): AplicacionDto {
  const p = aplicacion.instantanea();
  const { id, empresaId, renglones, costoTotalCentavos, areaTratadaCentesimas, anulacion, ...resto } = p;
  return {
    ...resto,
    id: id.valor,
    cicloCodigo: 'C-1',
    parcelaCodigo: null,
    bodegaNombre: 'Bodega',
    rubroNombre: 'Control fitosanitario',
    costoTotal: deCentavos(costoTotalCentavos),
    areaTratadaM2: areaTratadaCentesimas === null ? null : deCentavos(areaTratadaCentesimas),
    fechaDeAnulacion: anulacion?.fecha ?? null,
    motivoDeAnulacion: anulacion?.motivo ?? null,
    renglones: renglones.map((renglon, indice) => ({
      id: `renglon-${indice}`,
      articuloCodigo: 'A-1',
      articuloNombre: 'Insumo',
      costo: deCentavos(renglon.costoCentavos),
      ...renglon,
    })),
    avisos: [],
  } as unknown as AplicacionDto;
}

/** Aplicaciones en memoria: responden de repositorio y de consultas. */
export class AplicacionesEnMemoria implements RepositorioDeAplicaciones, ConsultasDeAplicaciones {
  private readonly registros = new Map<string, Aplicacion>();
  /** Lo llevado a variación, en centavos, sobre el primer renglón de la aplicación. */
  variaciones = 0;

  async buscarBloqueando(id: AplicacionId): Promise<Aplicacion | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(aplicacion: Aplicacion): Promise<void> {
    this.registros.set(aplicacion.id.valor, aplicacion);
  }

  async guardarAnulacion(aplicacion: Aplicacion): Promise<void> {
    this.registros.set(aplicacion.id.valor, aplicacion);
  }

  recalculoRepartido = false;

  async variacionesDe(aplicacionId: string): Promise<Map<string, number>> {
    const primero = this.registros.get(aplicacionId)?.instantanea().renglones[0];
    return new Map(primero && this.variaciones ? [[primero.movimientoId, this.variaciones]] : []);
  }

  async tieneRecalculoRepartido(): Promise<boolean> {
    return this.recalculoRepartido;
  }

  async listar(): Promise<AplicacionDto[]> {
    return [...this.registros.values()].map(aDto);
  }

  async obtener(aplicacionId: string): Promise<AplicacionDto> {
    const aplicacion = this.registros.get(aplicacionId);
    if (!aplicacion) throw new RecursoNoEncontrado('La aplicación');
    return aDto(aplicacion);
  }
}

/** Labores, rubros e insumos conocidos. */
export class ReferenciasDeAplicacionesEnMemoria implements ReferenciasDeAplicaciones {
  constructor(
    private readonly conocidos: {
      labores?: Record<string, LaborParaAplicar>;
      insumos?: Record<string, Partial<InsumoParaAplicar>>;
    } = {},
  ) {}

  async labor(laborId: string): Promise<LaborParaAplicar | null> {
    return this.conocidos.labores?.[laborId] ?? null;
  }

  async rubroActivo(): Promise<boolean> {
    return true;
  }

  async insumos(articuloIds: readonly string[]): Promise<Map<string, InsumoParaAplicar>> {
    const mapa = new Map<string, InsumoParaAplicar>();
    for (const id of articuloIds) {
      const conocido = this.conocidos.insumos?.[id];
      if (conocido)
        mapa.set(id, {
          nombre: 'Insumo',
          tipoDeInventario: 'materia_prima',
          diasDeCarencia: null,
          dosisRecomendada: null,
          ...conocido,
        });
    }
    return mapa;
  }
}

/** Inventarios en memoria: cada insumo cuesta lo que diga `costoPorUnidadCentavos` por unidad. */
export class InventarioEnMemoria implements InventarioParaAplicar {
  readonly salidas: SalidaPedida[] = [];
  readonly anuladas: string[] = [];
  falloAlSacar: Error | null = null;
  costoPorUnidadCentavos = 250;

  async sacar(_operador: Operador, pedido: SalidaPedida): Promise<SalidaHecha> {
    if (this.falloAlSacar) throw this.falloAlSacar;
    this.salidas.push(pedido);
    return {
      documentoId: crypto.randomUUID(),
      renglones: pedido.renglones.map((renglon) => ({
        movimientoId: crypto.randomUUID(),
        articuloId: renglon.articuloId,
        loteId: renglon.loteId,
        costoCentavos: Math.round(Number(renglon.cantidad) * this.costoPorUnidadCentavos),
        cantidadBase: Number(renglon.cantidad).toFixed(4),
        cantidadEscrita: Number(renglon.cantidad).toFixed(4),
        unidadEscritaId: renglon.unidadId,
      })),
    };
  }

  async anular(_operador: Operador, entrada: { aplicacionId: string }): Promise<void> {
    this.anuladas.push(entrada.aplicacionId);
  }
}

/** Recálculos en memoria: registra lo pendiente una sola vez por movimiento y documento. */
export class RecalculosEnMemoria implements RecalculosDeInsumos {
  readonly pedidos: PedidoDeRecalculos[] = [];
  readonly registrados: Array<{ movimientoId: string; documentoDeCostoId: string | null; fecha: string }> = [];
  tratamiento: RecalculoHecho['tratamiento'] = 'al_ciclo';
  /** Los ajustes de división que responde para el primer recálculo. */
  ajustes: AjusteAVariacion[] = [];
  diferenciaCentavos = 200;

  constructor(private readonly pendientes: RecalculoPorRegistrar[] = []) {}

  async porRegistrar(pedido: PedidoDeRecalculos): Promise<RecalculoPorRegistrar[]> {
    this.pedidos.push(pedido);
    return this.pendientes.filter((p) =>
      p.documentoDeCostoId === null
        ? pedido.movimientos.includes(p.movimientoId)
        : pedido.documentos.includes(p.documentoDeCostoId),
    );
  }

  async registrar(entrada: {
    movimientoId: string;
    documentoDeCostoId: string | null;
    fecha: string;
  }): Promise<RecalculoHecho | null> {
    const { movimientoId, documentoDeCostoId } = entrada;
    const repetido = this.registrados.some(
      (r) => r.movimientoId === movimientoId && r.documentoDeCostoId === documentoDeCostoId,
    );
    if (repetido) return null;
    this.registrados.push(entrada);
    const recalculoId = `recalculo-${this.registrados.length}`;
    return { recalculoId, tratamiento: this.tratamiento, diferenciaCentavos: this.diferenciaCentavos };
  }

  async ajustesDe(recalculoIds: readonly string[]): Promise<AjusteDeRecalculo[]> {
    return this.ajustes.map((ajuste) => ({ ...ajuste, recalculoId: recalculoIds[0]! }));
  }
}

/** Un repositorio de ciclos cuyo ciclo siempre está cerrado. */
export class CiclosCerradosEnMemoria extends CiclosEnMemoria {
  constructor(private readonly cerrado: Ciclo) {
    super([cerrado]);
  }

  override async buscarBloqueando() {
    return Object.assign(Object.create(this.cerrado), { estaAbierto: () => false }) as Ciclo;
  }
}
