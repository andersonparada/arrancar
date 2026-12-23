import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { AsignacionInvalida, AsignacionYaAnulada } from './errores-de-asignaciones.js';
import { exigirRentaValida, type RentaEnEspecie } from './renta-en-especie.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type AsignacionId = Identificador<'Asignacion'>;
export type EstadoDeAsignacion = 'vigente' | 'anulada';
/** Lo que se asigna desde el Libro de compras o desde Bancos. */
export type OrigenDeCompra = 'linea_de_compra' | 'movimiento_bancario';
export type OrigenDeAsignacion = OrigenDeCompra | 'renta_en_especie';

/** Lo que se decide al asignar: dónde cae el costo y de qué viene. */
export interface DatosDeAsignacion {
  fecha: string;
  fechaDelOrigen: string;
  localidadId: string;
  /** Nulo = bolsa común de la localidad. */
  cicloId: string | null;
  rubroId: string;
  origen: OrigenDeAsignacion;
  lineaDeDocumentoId: string | null;
  documentoDeCompraId: string | null;
  movimientoBancarioId: string | null;
  conceptoDeGastoId: string | null;
  conceptoBancarioId: string | null;
  montoCentavos: number;
  /** La parte de `montoCentavos` que es IVA no acreditable de la línea (siempre 0 fuera de una línea de compra). */
  ivaNoAcreditableCentavos: number;
  observaciones: string | null;
  /** Solo con origen `renta_en_especie`: el contrato, el mes, la cantidad y su valor de mercado. */
  renta: RentaEnEspecie | null;
}

export interface AnulacionDeAsignacion {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeAsignacion extends DatosDeAsignacion {
  id: AsignacionId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
  estado: EstadoDeAsignacion;
  anulacion: AnulacionDeAsignacion | null;
}

export interface NumeroDeAsignacion {
  anio: number;
  numero: number;
}

/**
 * El origen dice qué llaves lleva: la línea con su documento y su concepto de gasto, el movimiento con su concepto, o la
 * renta con su contrato (y ninguna de las otras).
 */
function exigirOrigenCoherente(datos: DatosDeAsignacion): void {
  const deLinea = [datos.lineaDeDocumentoId, datos.documentoDeCompraId, datos.conceptoDeGastoId];
  const deMovimiento = [datos.movimientoBancarioId, datos.conceptoBancarioId];
  const llaves: Record<OrigenDeAsignacion, Array<string | null>> = {
    linea_de_compra: deLinea,
    movimiento_bancario: deMovimiento,
    renta_en_especie: [],
  };
  const propias = llaves[datos.origen];
  const ajenas = [...deLinea, ...deMovimiento].filter((llave) => !propias.includes(llave));
  const conRenta = datos.origen === 'renta_en_especie';
  if (
    propias.some((llave) => llave === null) ||
    ajenas.some((llave) => llave !== null) ||
    conRenta !== (datos.renta !== null)
  )
    throw new AsignacionInvalida('El origen de la asignación no es coherente con sus llaves.');
  if (datos.renta !== null) exigirRentaValida(datos.renta, datos.cicloId);
}

function exigirIvaValido({ ivaNoAcreditableCentavos: iva, montoCentavos }: DatosDeAsignacion): void {
  if (!Number.isSafeInteger(iva) || iva < 0 || iva > montoCentavos)
    throw new AsignacionInvalida('El IVA no acreditable no puede ser negativo ni pasar del monto.');
}

function exigirDatosValidos(datos: DatosDeAsignacion): void {
  exigirFecha(datos.fecha, 'Fecha de la asignación');
  exigirFecha(datos.fechaDelOrigen, 'Fecha del origen');
  if (
    !Number.isSafeInteger(datos.montoCentavos) ||
    datos.montoCentavos <= 0 ||
    datos.montoCentavos > MAXIMO_EN_CENTAVOS
  )
    throw new AsignacionInvalida('El monto de la asignación debe ser mayor que cero.');
  exigirIvaValido(datos);
  if (datos.observaciones !== null && (datos.observaciones.length < 1 || datos.observaciones.length > 300))
    throw new AsignacionInvalida('Las observaciones llevan de 1 a 300 caracteres.');
  exigirOrigenCoherente(datos);
}

/**
 * Parte de una compra o de un movimiento de Bancos que se carga a un ciclo o a la bolsa común de una localidad
 * (`diseno-cultivos.md` §3.4 y §5.11). Una vez registrada solo se anula.
 */
export class Asignacion extends Entidad<AsignacionId> {
  private constructor(private propiedades: PropiedadesDeAsignacion) {
    super(propiedades.id);
  }

  /** @throws AsignacionInvalida si los datos no cumplen las reglas. */
  static registrar(
    contexto: { empresaId: Identificador<'Empresa'> } & NumeroDeAsignacion,
    datos: DatosDeAsignacion,
  ): Asignacion {
    exigirDatosValidos(datos);
    return new Asignacion({
      ...datos,
      ...contexto,
      id: Identificador.nuevo(),
      estado: 'vigente',
      anulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeAsignacion): Asignacion {
    return new Asignacion(propiedades);
  }

  get aBolsa(): boolean {
    return this.propiedades.cicloId === null;
  }

  /** El origen de una compra o de un movimiento de Bancos. @throws AsignacionInvalida si es una renta en especie. */
  get origenDeCompra(): OrigenDeCompra {
    if (this.propiedades.origen === 'renta_en_especie')
      throw new AsignacionInvalida('Una renta en especie no viene de una compra ni de un movimiento.');
    return this.propiedades.origen;
  }

  /** El documento del Libro de compras o el movimiento de Bancos de donde viene el costo (el origen de la partida que lo contabilizó). */
  get origenDocumentoId(): string {
    const { documentoDeCompraId, movimientoBancarioId } = this.propiedades;
    const id = documentoDeCompraId ?? movimientoBancarioId;
    if (!id) throw new AsignacionInvalida('Una renta en especie no viene de una compra ni de un movimiento.');
    return id;
  }

  get montoTexto(): string {
    return deCentavos(this.propiedades.montoCentavos);
  }

  /**
   * @throws AsignacionYaAnulada si ya estaba anulada.
   * @throws AsignacionInvalida si falta el motivo, es muy largo o la fecha es anterior a la de la asignación.
   */
  anular(anulacion: AnulacionDeAsignacion): void {
    if (this.propiedades.estado === 'anulada') throw new AsignacionYaAnulada();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new AsignacionInvalida('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new AsignacionInvalida('La anulación no puede ser anterior a la fecha de la asignación.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeAsignacion> {
    return { ...this.propiedades };
  }
}
