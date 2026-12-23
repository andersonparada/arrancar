import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { CostoDto, CostosDeActivoDto } from '../aplicacion/dto/costo.dto.js';
import type { ConsultasCostos } from '../aplicacion/puertos/consultas-costos.js';
import type { LineaConReferencia, LineasDelLibro } from '../aplicacion/puertos/lineas-del-libro.js';
import type { LectorDeUmbral } from '../aplicacion/puertos/lector-de-umbral.js';
import type {
  DescarteDeLinea,
  NuevoDescarte,
  RepositorioDescartes,
  ClasificacionDeDescarte,
} from '../aplicacion/puertos/repositorio-descartes.js';
import type { RepositorioCostos } from '../aplicacion/puertos/repositorio-costos.js';
import type { Costo, CostoId } from '../dominio/costo.js';
import type { ActivosEnMemoria } from './dobles-de-activos.js';

function clasificacionDe({ descripcion, contrapartida, conceptoDeGastoId }: ReturnType<Costo['instantanea']>) {
  return { descripcion, contrapartida, conceptoDeGastoId };
}

function aDto(costo: Costo): CostoDto {
  const c = costo.instantanea();
  return {
    id: c.id.valor,
    activoId: c.activoId,
    origen: c.origen,
    claseDeCosto: c.claseDeCosto,
    documentoDeCompraId: c.documentoDeCompraId,
    lineaDeDocumentoId: c.lineaDeDocumentoId,
    mejoraId: c.mejoraId,
    documento: null,
    proveedorNombre: null,
    fecha: c.fecha,
    monto: deCentavos(c.montoCentavos),
    aplicaAlLibroFiscal: c.aplicaAlLibroFiscal,
    motivoFueraDelLibroFiscal: c.motivoFueraDelLibroFiscal,
    noEsEdificacion: c.noEsEdificacion,
    documentoDeSoporte: c.documentoDeSoporte,
    ...clasificacionDe(c),
    estado: c.estado,
    anuladoEn: c.anuladoEn?.toISOString() ?? null,
    motivoDeAnulacion: c.motivoDeAnulacion,
  };
}

/** Guarda los costos en memoria y responde tanto de repositorio como de consultas. */
export class CostosEnMemoria implements RepositorioCostos, ConsultasCostos {
  readonly registros = new Map<string, Costo>();
  /** Las líneas que se bloquearon, en el orden en que se pidió. */
  readonly lineasBloqueadas: string[] = [];

  constructor(private readonly activos: ActivosEnMemoria) {}

  async agregarVarios(costos: readonly Costo[]): Promise<void> {
    for (const costo of costos) this.registros.set(costo.id.valor, costo);
  }

  async buscar(id: CostoId): Promise<Costo | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async guardar(costo: Costo): Promise<void> {
    this.registros.set(costo.id.valor, costo);
  }

  async bloquearLineas(lineaIds: readonly string[]): Promise<void> {
    this.lineasBloqueadas.push(...[...new Set(lineaIds)].sort());
  }

  async totalesVigentes(activoIds: readonly string[]): Promise<Map<string, number>> {
    const totales = new Map<string, number>(activoIds.map((id) => [id, 0]));
    for (const costo of this.vigentes()) {
      const { activoId, montoCentavos } = costo.instantanea();
      if (totales.has(activoId)) totales.set(activoId, totales.get(activoId)! + montoCentavos);
    }
    return totales;
  }

  async vigentesDeActivo(activoId: string): Promise<Costo[]> {
    return this.vigentes().filter((costo) => costo.instantanea().activoId === activoId);
  }

  async vigentesDeMejora(mejoraId: string): Promise<Costo[]> {
    return this.vigentes().filter((costo) => costo.instantanea().mejoraId === mejoraId);
  }

  async vigentesDeDivision(divisionId: string): Promise<Costo[]> {
    return this.vigentes().filter((costo) => costo.instantanea().divisionId === divisionId);
  }

  async vigentesDeSalidaDeInventario(documentoId: string, activoId: string): Promise<Costo[]> {
    return this.vigentes().filter((costo) => {
      const c = costo.instantanea();
      return c.referenciaDeOrigen === documentoId && c.activoId === activoId;
    });
  }

  /** Los costos que la prueba marca como anteriores a una división vigente (por omisión, ninguno). */
  readonly anterioresADivision = new Set<string>();

  async esAnteriorAUnaDivisionVigente(costoId: string): Promise<boolean> {
    return this.anterioresADivision.has(costoId);
  }

  async codigosDeActivosConCostosDelDocumento(documentoId: string): Promise<string[]> {
    const activoIds = new Set(
      this.vigentes()
        .filter((costo) => costo.instantanea().documentoDeCompraId === documentoId)
        .map((costo) => costo.instantanea().activoId),
    );
    return [...activoIds].map((id) => this.activos.registros.get(id)!.instantanea().codigo).sort();
  }

  capitalizadoDeLinea(lineaId: string): number {
    return this.vigentes()
      .filter((costo) => costo.instantanea().lineaDeDocumentoId === lineaId)
      .reduce((suma, costo) => suma + costo.instantanea().montoCentavos, 0);
  }

  async deActivo(activoId: string): Promise<CostosDeActivoDto> {
    const suyos = [...this.registros.values()].filter((costo) => costo.instantanea().activoId === activoId);
    const total = suyos
      .filter((c) => c.instantanea().estado === 'vigente')
      .reduce((suma, c) => suma + c.instantanea().montoCentavos, 0);
    return { costos: suyos.map(aDto), total: deCentavos(total) };
  }

  async obtener(costoId: string): Promise<CostoDto> {
    const costo = this.registros.get(costoId);
    if (!costo) throw new RecursoNoEncontrado('El costo');
    return aDto(costo);
  }

  private vigentes(): Costo[] {
    return [...this.registros.values()].filter((costo) => costo.instantanea().estado === 'vigente');
  }
}

type CamposDeCompra = 'conceptoId' | 'ivaNoAcreditableCentavos' | 'emisionDeLaFacturaAfectada';
type LineaSembrada = Omit<LineaConReferencia, 'capitalizadoCentavos' | 'descartada' | CamposDeCompra> &
  Partial<Pick<LineaConReferencia, CamposDeCompra>>;

/** Las líneas del libro en memoria; lo capitalizado sale de los costos y lo descartado, de los descartes. */
export class LineasEnMemoria implements LineasDelLibro {
  private readonly lineas = new Map<string, Required<LineaSembrada>>();

  constructor(
    private readonly costos: CostosEnMemoria,
    private readonly descartes: DescartesEnMemoria,
  ) {}

  sembrar(linea: LineaSembrada): void {
    const completa = {
      conceptoId: 'concepto-1',
      ivaNoAcreditableCentavos: 0,
      emisionDeLaFacturaAfectada: null,
      ...linea,
    };
    this.lineas.set(linea.lineaId, completa);
  }

  async buscar(lineaIds: readonly string[]): Promise<LineaConReferencia[]> {
    return lineaIds.flatMap((id) => {
      const linea = this.lineas.get(id);
      if (!linea) return [];
      const descartada = [...this.descartes.registros.values()].some((d) => d.lineaId === id && d.vigente);
      return [{ ...linea, capitalizadoCentavos: this.costos.capitalizadoDeLinea(id), descartada }];
    });
  }
}

/** Los descartes en memoria. */
export class DescartesEnMemoria implements RepositorioDescartes {
  readonly registros = new Map<string, DescarteDeLinea>();
  /** El instante con que quedan los descartes que se agreguen. */
  ahora = new Date('2026-11-18T18:00:00.000Z');

  async vigente(lineaId: string): Promise<DescarteDeLinea | null> {
    const encontrado = [...this.registros.values()].find((d) => d.lineaId === lineaId && d.vigente);
    return encontrado ? { ...encontrado } : null;
  }

  async porId(descarteId: string): Promise<DescarteDeLinea | null> {
    const encontrado = this.registros.get(descarteId);
    return encontrado ? { ...encontrado } : null;
  }

  async agregar({ empresaId: _empresa, ...descarte }: NuevoDescarte): Promise<void> {
    const guardado = { ...descarte, descartadaEn: this.ahora, vigente: true, eventoPublicado: true };
    this.registros.set(descarte.id, guardado);
  }

  async completar(descarteId: string, clasificacion: ClasificacionDeDescarte): Promise<void> {
    Object.assign(this.registros.get(descarteId)!, clasificacion, { eventoPublicado: true });
  }

  async devolver(descarteId: string): Promise<void> {
    this.registros.get(descarteId)!.vigente = false;
  }
}

export class UmbralFijo implements LectorDeUmbral {
  constructor(public centavos = 0) {}

  async paraEmpresa(): Promise<number> {
    return this.centavos;
  }
}
