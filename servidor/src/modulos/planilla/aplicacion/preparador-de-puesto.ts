import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { DepartamentoInactivo } from '../dominio/errores-de-puesto.js';
import {
  CLAVES_DE_OFICIO,
  exigirConceptosAdmitidos,
  type InformacionDeConcepto,
} from '../dominio/conceptos-de-puesto.js';
import type { ConceptoDePuesto, DatosDePuesto, TipoDePago } from '../dominio/datos-de-puesto.js';
import type { PuestoDto, SolicitudDePuesto } from './dto/puesto.dto.js';
import type { ConsultasDeConceptosDelPuesto } from './puertos/consultas-de-conceptos-del-puesto.js';
import type { ConsultasPuestos } from './puertos/consultas-puestos.js';

/** Lo que de seguro puede escribirse de un puesto que ya existe: todo menos si está activo. */
export type DatosEditablesDePuesto = Omit<DatosDePuesto, 'activo'>;

/** Pone a un puesto sus conceptos, revisados contra el catálogo de la empresa, y revisa su departamento. */
export class PreparadorDePuesto {
  constructor(
    private readonly conceptos: ConsultasDeConceptosDelPuesto,
    private readonly consultas: Pick<ConsultasPuestos, 'departamentoEstaActivo'>,
    /** Siembra los conceptos de ley de la empresa si todavía no los tiene. */
    private readonly sembrarConceptosDeLey: (operador: Operador) => Promise<void>,
  ) {}

  /**
   * Los datos de un puesto nuevo: sin conceptos escritos, se proponen los de oficio del tipo de pago.
   * @throws ConceptoNoAdmitidoEnPuesto, DepartamentoInactivo o RecursoNoEncontrado si algo no se admite o no existe.
   */
  async paraCrear(operador: Operador, solicitud: SolicitudDePuesto): Promise<DatosDePuesto> {
    await this.sembrarConceptosDeLey(operador);
    const conceptos = solicitud.conceptos ?? (await this.deOficio(solicitud.tipoDePago));
    await this.revisarConceptos(conceptos, new Set());
    await this.revisarDepartamento(solicitud.departamentoId);
    return { ...solicitud, conceptos, activo: true };
  }

  /** Los datos de un puesto que se edita: sin conceptos escritos, se dejan los que tiene. */
  async paraEditar(
    operador: Operador,
    solicitud: SolicitudDePuesto,
    actual: PuestoDto,
  ): Promise<DatosEditablesDePuesto> {
    await this.sembrarConceptosDeLey(operador);
    const propios = actual.conceptos.map(({ conceptoId, valor, cantidad }) => ({ conceptoId, valor, cantidad }));
    const conceptos = solicitud.conceptos ?? propios;
    await this.revisarConceptos(conceptos, new Set(propios.map(({ conceptoId }) => conceptoId)));
    if (solicitud.departamentoId !== actual.departamentoId) await this.revisarDepartamento(solicitud.departamentoId);
    return { ...solicitud, conceptos };
  }

  /** Los conceptos de ley que se proponen para un tipo de pago, ya sembrados. */
  async propuestaDeConceptos(operador: Operador, tipoDePago: TipoDePago): Promise<InformacionDeConcepto[]> {
    await this.sembrarConceptosDeLey(operador);
    return this.informacionDeOficio(tipoDePago);
  }

  /** Los conceptos de oficio del tipo de pago, en el orden de `CLAVES_DE_OFICIO`. */
  private async informacionDeOficio(tipoDePago: TipoDePago): Promise<InformacionDeConcepto[]> {
    const claves = CLAVES_DE_OFICIO[tipoDePago];
    const encontrados = await this.conceptos.porClaves(claves);
    return claves.flatMap((clave) => encontrados.filter((concepto) => concepto.claveDeSistema === clave));
  }

  private async deOficio(tipoDePago: TipoDePago): Promise<ConceptoDePuesto[]> {
    const informacion = await this.informacionDeOficio(tipoDePago);
    return informacion.map(({ id }) => ({ conceptoId: id, valor: null, cantidad: null }));
  }

  private async revisarConceptos(conceptos: readonly ConceptoDePuesto[], previos: ReadonlySet<string>): Promise<void> {
    const encontrados = await this.conceptos.porIds(conceptos.map(({ conceptoId }) => conceptoId));
    exigirConceptosAdmitidos(conceptos, new Map(encontrados.map((concepto) => [concepto.id, concepto])), previos);
  }

  /** @throws RecursoNoEncontrado si no existe; DepartamentoInactivo si está inactivo. */
  private async revisarDepartamento(departamentoId: string | null): Promise<void> {
    if (departamentoId === null) return;
    if (!(await this.consultas.departamentoEstaActivo(departamentoId))) throw new DepartamentoInactivo();
  }
}
