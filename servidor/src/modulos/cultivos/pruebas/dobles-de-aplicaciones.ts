import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { Aplicacion, AplicacionId } from '../dominio/aplicacion.js';
import type { Ciclo } from '../dominio/ciclo.js';
import { CiclosEnMemoria } from './dobles-de-labores.js';
import type { AplicacionDto } from '../aplicacion/dto/aplicacion.dto.js';
import type {
  AjusteAVariacion,
  ConsultasDeAplicaciones,
  InsumoAfectado,
  InsumoParaAplicar,
  InventarioParaAplicar,
  LaborParaAplicar,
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

/** Recálculos en memoria: lo que se registra se guarda, y repetir un evento no vuelve a registrar. */
export class RecalculosEnMemoria implements RecalculosDeInsumos {
  readonly registrados: Array<{ aplicacionId: string; movimientoId: string; diferenciaCentavos: number }> = [];
  tratamiento: 'al_ciclo' | 'a_variacion' = 'al_ciclo';
  ajustes: AjusteAVariacion[] = [];

  constructor(private readonly afectados: InsumoAfectado[] = []) {}

  async aplicacionesDe(movimientoIds: readonly string[]): Promise<InsumoAfectado[]> {
    return this.afectados.filter((afectado) => movimientoIds.includes(afectado.movimientoId));
  }

  async registrar(entrada: {
    aplicacionId: string;
    movimientoId: string;
    eventoId: string;
    diferenciaCentavos: number;
  }): Promise<'al_ciclo' | 'a_variacion' | null> {
    const repetido = this.registrados.some(
      (r) => r.movimientoId === entrada.movimientoId && r.aplicacionId === entrada.aplicacionId,
    );
    if (repetido) return null;
    this.registrados.push(entrada);
    return this.tratamiento;
  }

  async ajustesAVariacion(): Promise<AjusteAVariacion[]> {
    return this.ajustes;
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
