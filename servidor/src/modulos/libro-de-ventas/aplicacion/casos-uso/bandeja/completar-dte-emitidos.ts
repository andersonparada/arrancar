import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import type { TipoDeLinea } from '../../../dominio/calculo-de-lineas.js';
import {
  cambiosDefinidos,
  exigirBorradorValido,
  type CambiosAlBorrador,
} from '../../../dominio/bandeja/reglas-del-borrador.js';
import type { DteEmitidoDto } from '../../dto/dte-emitido.dto.js';
import { ClienteInactivo, ConceptoDeIngresoInactivo } from '../../errores.js';
import type { CatalogosParaDocumentos, RepositorioDeDocumentosDeVenta } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasDeLaBandeja, RepositorioDeDteEmitidos } from '../../puertos/puertos-de-la-bandeja.js';
import { dtoDeDteEmitido } from './dto-de-dte-emitido.js';
import { ProponedorDeDte } from './proponedor-de-dte.js';

/** Los campos que se pueden llenar con su propuesta en vez de escribirlos. */
export const CAMPOS_CON_PROPUESTA = ['clienteId', 'conceptoDeIngresoId', 'claseFiscal'] as const;
export type CampoConPropuesta = (typeof CAMPOS_CON_PROPUESTA)[number];

export interface PeticionDeCompletar {
  ids: readonly string[];
  cambios: CambiosAlBorrador;
  /** Los campos que se llenan con la propuesta de cada fila (después de aplicar `cambios`). */
  aplicarPropuestas: readonly CampoConPropuesta[];
}

/** Cambiar el concepto deja el tipo de línea del concepto nuevo (el del anterior ya no vale), salvo que se escriba. */
function conTipoDeLinea(cambios: CambiosAlBorrador, tipo: TipoDeLinea | null): CambiosAlBorrador {
  if (!('conceptoDeIngresoId' in cambios) || 'tipoDeLinea' in cambios) return cambios;
  return { ...cambios, tipoDeLinea: tipo };
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  filas: RepositorioDeDteEmitidos;
  catalogos: CatalogosParaDocumentos;
  repositorioDeDocumentos: Pick<RepositorioDeDocumentosDeVenta, 'buscar'>;
  consultasDeLaBandeja: ConsultasDeLaBandeja;
}

/**
 * Completa en lote el borrador de filas pendientes: el cliente, el concepto, el tipo de línea, la clase fiscal, el
 * destino y la factura que corrige una nota, ya sea con lo que escribe el usuario o con la propuesta de cada fila. No
 * audita: es un borrador. Todas las filas cambian o ninguna.
 */
export class CompletarDteEmitidos {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si una fila, el cliente, el concepto o la factura no existen.
   * @throws DteNoEstaPendiente, ClienteInactivo, ConceptoDeIngresoInactivo, BorradorDeDteInvalido o FacturaSoloEnNotas.
   */
  ejecutar(operador: Operador, peticion: PeticionDeCompletar): Promise<DteEmitidoDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cambios = cambiosDefinidos(peticion.cambios);
      await this.exigirCatalogos(cambios);
      const proponedor = new ProponedorDeDte(this.dependencias.consultasDeLaBandeja);
      const resultado: DteEmitidoDto[] = [];
      for (const id of new Set(peticion.ids)) {
        const fila = await this.fila(id);
        await this.completar(fila, { ...peticion, cambios }, proponedor);
        resultado.push(dtoDeDteEmitido(fila, await proponedor.proponer(fila)));
      }
      return resultado;
    });
  }

  private async completar(fila: DteEmitido, peticion: PeticionDeCompletar, proponedor: ProponedorDeDte) {
    const datos = fila.instantanea();
    const { documentoAfectadoId } = peticion.cambios;
    const afectada = documentoAfectadoId === undefined ? datos.documentoAfectadoId : documentoAfectadoId;
    const tipoDeLaFactura = afectada ? await this.dependencias.consultasDeLaBandeja.tipoDelDocumento(afectada) : null;
    exigirBorradorValido(datos, peticion.cambios, tipoDeLaFactura);
    fila.completar(conTipoDeLinea(peticion.cambios, null));
    if (peticion.aplicarPropuestas.length > 0) {
      const propuesta = await proponedor.proponer(fila);
      const campos = peticion.aplicarPropuestas.map((campo) => ({ [campo]: propuesta[campo] }));
      fila.completar(conTipoDeLinea(Object.assign({}, ...campos), propuesta.tipoDeLinea));
    }
    await this.dependencias.filas.guardar(fila);
  }

  private async fila(id: string): Promise<DteEmitido> {
    const fila = await this.dependencias.filas.bloquear(Identificador.desde<'DteEmitido'>(id));
    if (!fila) throw new RecursoNoEncontrado('El DTE emitido');
    return fila;
  }

  /** El cliente, el concepto y la factura que se escogen existen (y están activos); el borrador solo guarda sus ids. */
  private async exigirCatalogos({ clienteId, conceptoDeIngresoId, documentoAfectadoId }: CambiosAlBorrador) {
    if (clienteId) await this.exigirCliente(clienteId);
    if (conceptoDeIngresoId) await this.exigirConcepto(conceptoDeIngresoId);
    if (documentoAfectadoId && !(await this.dependencias.repositorioDeDocumentos.buscar(documentoAfectadoId, false))) {
      throw new RecursoNoEncontrado('La factura');
    }
  }

  private async exigirCliente(clienteId: string): Promise<void> {
    const cliente = await this.dependencias.catalogos.cliente(clienteId);
    if (!cliente) throw new RecursoNoEncontrado('El cliente');
    if (!cliente.activo) throw new ClienteInactivo();
  }

  private async exigirConcepto(conceptoId: string): Promise<void> {
    const [concepto] = await this.dependencias.catalogos.conceptos([conceptoId]);
    if (!concepto) throw new RecursoNoEncontrado('El concepto de ingreso');
    if (!concepto.activo) throw new ConceptoDeIngresoInactivo();
  }
}
