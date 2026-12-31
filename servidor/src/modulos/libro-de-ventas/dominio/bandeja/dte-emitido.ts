import { DatoInvalido } from '../../../core/compartido/dominio/errores.js';
import { Entidad } from '../../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ClaseFiscal, TipoDeLinea } from '../calculo-de-lineas.js';
import type { DestinoSolicitado } from '../destino-del-documento.js';
import type { TipoDeIdentificacion } from '../receptor.js';
import type { TipoDte } from '../tipos-de-documento.js';
import { DteNoEstaPendiente } from './errores-de-bandeja.js';
import { exigirTransicion, type EstadoDeDte, type EstadoDeDteEnLaSat, type MotivoDeBloqueo } from './estado-de-dte.js';

export type DteEmitidoId = Identificador<'DteEmitido'>;

/** Los datos del DTE tal como los dice la SAT: solo los escribe la importación. Los montos viajan como texto. */
export interface DatosDelDte {
  autorizacionFel: string;
  tipoDte: TipoDte;
  serie: string;
  numero: string;
  fechaEmision: string;
  nitEmisor: string;
  codigoDeEstablecimiento: number | null;
  tipoDeIdentificacion: TipoDeIdentificacion;
  nitReceptor: string;
  nombreReceptor: string;
  total: string;
  iva: string;
  otrosImpuestos: string;
  otrosImpuestosDetalle: Record<string, string>;
  moneda: string;
  filaOriginal: Record<string, string>;
  estadoSat: EstadoDeDteEnLaSat;
  anuladoEnLaSatEl: string | null;
}

/** Lo que el usuario completa antes de registrar; se puede llenar en varias sesiones. */
export interface BorradorDelDte {
  clienteId: string | null;
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  claseFiscal: ClaseFiscal | null;
  destino: Exclude<DestinoSolicitado, null | undefined> | null;
  documentoAfectadoId: string | null;
}

/** Dónde está la fila en la bandeja y por qué. */
export interface SituacionEnLaBandeja {
  estado: EstadoDeDte;
  documentoId: string | null;
  motivoDeDescarte: string | null;
  descartadoEn: Date | null;
  descartadoPor: string | null;
  motivoDeBloqueo: MotivoDeBloqueo | null;
}

export interface PropiedadesDeDteEmitido extends DatosDelDte, BorradorDelDte, SituacionEnLaBandeja {
  id: DteEmitidoId;
  empresaId: Identificador<'Empresa'>;
  /** El último lote que trajo la fila. */
  loteId: string;
  /** El lote que la creó. */
  primerLoteId: string;
}

/** Quién descarta, cuándo y por qué. */
export interface DescarteDeDte {
  motivo: string;
  por: string;
  en: Date;
}

const MAXIMO_DEL_MOTIVO = 300;
/** Con esto empieza el motivo de la factura que la SAT rechazó y otra sustituyó: esa fila no se restaura. */
const MOTIVO_DE_SUSTITUCION = 'Rechazada por la SAT, sustituida por';
const BORRADOR_VACIO: BorradorDelDte = {
  clienteId: null,
  conceptoDeIngresoId: null,
  tipoDeLinea: null,
  claseFiscal: null,
  destino: null,
  documentoAfectadoId: null,
};
const LIMPIA: Omit<SituacionEnLaBandeja, 'estado'> = {
  documentoId: null,
  motivoDeDescarte: null,
  descartadoEn: null,
  descartadoPor: null,
  motivoDeBloqueo: null,
};

/** El DTE que se descarta lleva un motivo de 1 a 300 caracteres. */
export class MotivoDeDescarteInvalido extends DatoInvalido {
  readonly codigo = 'motivo_de_descarte_invalido';

  constructor() {
    super('Escriba el motivo del descarte (hasta 300 caracteres).');
  }
}

/** Una fila de la bandeja de DTE emitidos. Los datos de la SAT no cambian aquí: el estado sí, con sus transiciones. */
export class DteEmitido extends Entidad<DteEmitidoId> {
  private constructor(private propiedades: PropiedadesDeDteEmitido) {
    super(propiedades.id);
  }

  /** Una fila nueva: entra `pendiente` y con el borrador vacío. */
  static crear(origen: {
    empresaId: Identificador<'Empresa'>;
    loteId: string;
    datos: DatosDelDte;
    borrador?: Partial<BorradorDelDte>;
  }): DteEmitido {
    const { empresaId, loteId, datos, borrador } = origen;
    return new DteEmitido({
      ...datos,
      ...BORRADOR_VACIO,
      ...borrador,
      ...LIMPIA,
      estado: 'pendiente',
      id: Identificador.nuevo(),
      empresaId,
      loteId,
      primerLoteId: loteId,
    });
  }

  static reconstruir(propiedades: PropiedadesDeDteEmitido): DteEmitido {
    return new DteEmitido(propiedades);
  }

  get estado(): EstadoDeDte {
    return this.propiedades.estado;
  }

  /** Registrarla sería un segundo ingreso: el libro ya tiene la factura que la sustituyó. */
  get fueSustituida(): boolean {
    return this.propiedades.motivoDeDescarte?.startsWith(MOTIVO_DE_SUSTITUCION) ?? false;
  }

  /** Una factura especial que la empresa emite es su compra: se registra en Libro de compras. */
  get esUnaCompra(): boolean {
    return this.propiedades.tipoDte === 'FESP';
  }

  /** @throws TransicionDeDteInvalida si ya está registrada. */
  registrar(documentoId: string): void {
    this.mover('registrado', { documentoId });
  }

  /** Vuelve a `pendiente`: se anuló o eliminó su documento, se restauró un descarte o se liberó un bloqueo. */
  devolverAPendiente(): void {
    this.mover('pendiente', {});
  }

  /** @throws MotivoDeDescarteInvalido si el motivo está vacío o pasa de 300; TransicionDeDteInvalida si no se puede. */
  descartar({ motivo, por, en }: DescarteDeDte): void {
    const limpio = motivo.trim();
    if (limpio.length === 0 || limpio.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeDescarteInvalido();
    this.mover('descartado', { motivoDeDescarte: limpio, descartadoPor: por, descartadoEn: en });
  }

  /** Aparta la factura rechazada por la SAT, esté como esté, al certificarse la que la sustituye. */
  descartarPorSustitucion(sustituta: string, { por, en }: Omit<DescarteDeDte, 'motivo'>): void {
    if (this.propiedades.estado === 'registrado' || this.propiedades.estado === 'descartado') this.devolverAPendiente();
    this.descartar({ motivo: `${MOTIVO_DE_SUSTITUCION} ${sustituta}`, por, en });
  }

  /** Pone lo que el usuario completó; el borrador solo se cambia mientras la fila está pendiente.
   * @throws DteNoEstaPendiente si ya no lo está.
   */
  completar(cambios: Partial<BorradorDelDte>): void {
    if (this.propiedades.estado !== 'pendiente') throw new DteNoEstaPendiente(this.propiedades.estado);
    this.propiedades = { ...this.propiedades, ...cambios };
  }

  /** @throws TransicionDeDteInvalida si no se puede bloquear. */
  bloquear(motivo: MotivoDeBloqueo): void {
    this.mover('bloqueado', { motivoDeBloqueo: motivo });
  }

  /** Una nueva carga trajo la fila otra vez: se actualizan los datos de la SAT y el último lote; el estado y el borrador no se tocan. */
  actualizarDatosDeLaSat(datos: DatosDelDte, loteId: string): void {
    this.propiedades = { ...this.propiedades, ...datos, loteId };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeDteEmitido> {
    return { ...this.propiedades };
  }

  private mover(hacia: EstadoDeDte, datos: Partial<SituacionEnLaBandeja>): void {
    exigirTransicion(this.propiedades.estado, hacia);
    this.propiedades = { ...this.propiedades, ...LIMPIA, ...datos, estado: hacia };
  }
}
