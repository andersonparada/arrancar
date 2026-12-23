import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { ContratoDto, FiltrosDeContratos, ParcelaDeContratoDto } from '../aplicacion/dto/contrato.dto.js';
import type {
  ConsultasContratos,
  ContratoQueTraslapa,
  ReferenciasDeContratos,
  RepositorioContratos,
} from '../aplicacion/puertos/contratos.js';
import type { LecturaDeRamas, NodoDeRamaDeParcelas } from '../aplicacion/puertos/ramas-de-parcelas.js';
import type { Contrato, ContratoId } from '../dominio/contrato.js';
import type { ParcelaDelContrato } from '../dominio/datos-de-contrato.js';
import type { ParcelasEnMemoria } from './dobles-de-parcelas.js';

/** Guarda los contratos y sus parcelas en memoria y responde tanto de repositorio como de consultas. */
export class ContratosEnMemoria implements RepositorioContratos, ConsultasContratos {
  readonly registros = new Map<string, Contrato>();
  readonly parcelasPorContrato = new Map<string, ParcelaDelContrato[]>();

  constructor(private readonly parcelas: ParcelasEnMemoria) {}

  async buscarBloqueando(id: ContratoId): Promise<Contrato | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void> {
    this.registros.set(contrato.id.valor, contrato);
    this.parcelasPorContrato.set(contrato.id.valor, parcelas);
  }

  async guardar(contrato: Contrato): Promise<void> {
    this.registros.set(contrato.id.valor, contrato);
  }

  async reemplazarParcelas(contrato: Contrato, parcelas: ParcelaDelContrato[]): Promise<void> {
    this.parcelasPorContrato.set(contrato.id.valor, parcelas);
  }

  async eliminar(contrato: Contrato): Promise<void> {
    this.registros.delete(contrato.id.valor);
    this.parcelasPorContrato.delete(contrato.id.valor);
  }

  async listar(filtros: FiltrosDeContratos): Promise<ContratoDto[]> {
    const todos = [...this.registros.keys()].map((id) => this.aDto(id));
    return todos.filter(
      (contrato) =>
        (!filtros.lado || contrato.lado === filtros.lado) &&
        (!filtros.estado || contrato.estado === filtros.estado) &&
        (!filtros.parcelaId || contrato.parcelas.some(({ parcelaId }) => parcelaId === filtros.parcelaId)),
    );
  }

  async obtener(contratoId: string): Promise<ContratoDto> {
    if (!this.registros.has(contratoId)) throw new RecursoNoEncontrado('El contrato');
    return this.aDto(contratoId);
  }

  async recibidosSobre(parcelaIds: readonly string[]): Promise<ContratoDto[]> {
    return (await this.listar({ lado: 'recibido' })).filter(
      (c) => c.estado !== 'anulado' && c.parcelas.some(({ parcelaId }) => parcelaIds.includes(parcelaId)),
    );
  }

  async recibidosQueTraslapan(consulta: {
    contratoId: string;
    parcelaIds: string[];
    desde: string;
    hasta: string | null;
  }): Promise<ContratoQueTraslapa[]> {
    return [...this.registros.keys()]
      .filter((id) => id !== consulta.contratoId)
      .map((id) => this.aDto(id))
      .filter(
        (c) =>
          c.lado === 'recibido' &&
          c.estado === 'vigente' &&
          (c.fechaDeFin === null || c.fechaDeFin >= consulta.desde) &&
          (consulta.hasta === null || c.fechaDeInicio <= consulta.hasta),
      )
      .flatMap((c) =>
        c.parcelas
          .filter(({ parcelaId }) => consulta.parcelaIds.includes(parcelaId))
          .map(({ codigo }) => ({ contratoId: c.id, numero: c.numero, parcelaCodigo: codigo })),
      );
  }

  private aDto(contratoId: string): ContratoDto {
    const { id, empresaId, anuladoPor, anuladoEn, ...datos } = this.registros.get(contratoId)!.instantanea();
    return {
      ...datos,
      id: id.valor,
      anuladoEn: anuladoEn?.toISOString() ?? null,
      localidadNombre: 'Finca de prueba',
      articuloNombre: null,
      unidadDeEspecieNombre: null,
      parcelas: this.parcelasDto(contratoId),
      debeInscribirse: false,
    };
  }

  private parcelasDto(contratoId: string): ParcelaDeContratoDto[] {
    return (this.parcelasPorContrato.get(contratoId) ?? []).map(({ parcelaId, superficieM2 }) => {
      const parcela = this.parcelas.registros.get(parcelaId)!.instantanea();
      return { parcelaId, codigo: parcela.codigo, nombre: parcela.nombre, superficieM2 };
    });
  }
}

/** Los terceros de la cuenta de prueba: el id → nombre, y el NIT o nombre → id. */
export class ReferenciasDeContratosEnMemoria implements ReferenciasDeContratos {
  readonly terceros = new Map<string, string>();

  readonly articulos = new Set<string>();
  readonly unidades = new Map<string, { nombre: string; simbolo: string }>();

  async articuloActivo(articuloId: string): Promise<boolean> {
    return this.articulos.has(articuloId);
  }

  async unidadActiva(unidadId: string) {
    return this.unidades.get(unidadId) ?? null;
  }

  async nombreDelTercero(terceroId: string): Promise<string | null> {
    return this.terceros.get(terceroId) ?? null;
  }

  async terceroPorNitONombre(texto: string): Promise<string | null> {
    const encontrados = [...this.terceros].filter(([, nombre]) => nombre.toLowerCase() === texto.toLowerCase());
    return encontrados.length === 1 ? (encontrados[0]?.[0] ?? null) : null;
  }
}

/** Los árboles de las parcelas en memoria: se entregan todas, con la útil que cada prueba anote. */
export class RamasEnMemoria implements LecturaDeRamas {
  readonly utiles = new Map<string, string>();

  constructor(private readonly parcelas: ParcelasEnMemoria) {}

  async de(): Promise<NodoDeRamaDeParcelas[]> {
    return [...this.parcelas.registros.values()].map((parcela) => {
      const { id, parcelaMadreId, codigo, nombre, activo } = parcela.instantanea();
      const util = this.utiles.get(id.valor) ?? null;
      return {
        parcelaId: id.valor,
        madreId: parcelaMadreId,
        codigo,
        nombre,
        activa: activo,
        superficieUtilM2: util,
      };
    });
  }
}
