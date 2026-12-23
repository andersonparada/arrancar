import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { CostoId, DatosDeCostoManual, PropiedadesDeCosto } from './propiedades-de-costo.js';
import { CostoInvalido, CostoNoAnulable } from './errores-de-costo.js';
import type { LineaCapitalizable } from './linea-capitalizable.js';
import {
  contrapartidaValida,
  datosFiscalesValidos,
  MOTIVO_MAXIMO,
  SOPORTE_MAXIMO,
  textoLimitado,
} from './validaciones-de-costo.js';
import type { ClaseDeCosto } from './tipos-de-costo.js';

export type { CostoId, DatosDeCostoManual, PropiedadesDeCosto };

const PROPIEDADES_INICIALES = {
  mejoraId: null,
  divisionId: null,
  referenciaDeOrigen: null,
  noEsEdificacion: false,
  documentoDeSoporte: null,
  archivoId: null,
  descripcion: null,
  conceptoDeGastoId: null,
  contrapartida: null,
  costoRaizId: null,
  estado: 'vigente',
  anuladoEn: null,
  anuladoPor: null,
  motivoDeAnulacion: null,
} as const;

/** Un costo capitalizado a un activo: de una línea del libro o escrito a mano con su soporte. */
export class Costo extends Entidad<CostoId> {
  private constructor(private propiedades: PropiedadesDeCosto) {
    super(propiedades.id);
  }

  /** El costo de una parte de una línea del libro (siempre va al libro fiscal). */
  static deLinea(entrada: {
    empresaId: Identificador<'Empresa'>;
    activoId: string;
    linea: LineaCapitalizable;
    claseDeCosto: ClaseDeCosto;
    montoCentavos: number;
    noEsEdificacion: boolean;
    mejoraId?: string;
    conceptoDeGastoId?: string | null;
  }): Costo {
    const { linea, ...resto } = entrada;
    return new Costo({
      ...PROPIEDADES_INICIALES,
      ...resto,
      id: Identificador.nuevo(),
      origen: 'linea_de_compra',
      documentoDeCompraId: linea.documentoId,
      lineaDeDocumentoId: linea.lineaId,
      fecha: linea.fechaEmision,
      aplicaAlLibroFiscal: true,
      motivoFueraDelLibroFiscal: null,
    });
  }

  /**
   * Un costo sin línea del libro: DUCA, planilla de construcción, aporte, donación. Siempre suma.
   * @throws CostoInvalido si falta el soporte, el motivo de quedar fuera del libro fiscal o algo pasa de su largo.
   */
  static manual(empresaId: Identificador<'Empresa'>, activoId: string, datos: DatosDeCostoManual): Costo {
    const soporte = textoLimitado(datos.documentoDeSoporte, 'Documento de soporte', SOPORTE_MAXIMO);
    if (!soporte) throw new CostoInvalido('Escriba el documento de soporte del costo (DUCA, planilla, acta…).');
    if (!Number.isInteger(datos.montoCentavos) || datos.montoCentavos <= 0)
      throw new CostoInvalido('El monto de un costo manual es mayor que cero.');
    return new Costo({
      ...PROPIEDADES_INICIALES,
      ...datosFiscalesValidos(datos),
      id: Identificador.nuevo(),
      empresaId,
      activoId,
      origen: 'manual',
      claseDeCosto: datos.claseDeCosto,
      documentoDeCompraId: null,
      lineaDeDocumentoId: null,
      fecha: datos.fecha,
      montoCentavos: datos.montoCentavos,
      noEsEdificacion: datos.noEsEdificacion,
      mejoraId: datos.mejoraId ?? null,
      contrapartida: contrapartidaValida(datos.contrapartida),
      conceptoDeGastoId: datos.conceptoDeGastoId ?? null,
      documentoDeSoporte: soporte,
      descripcion: textoLimitado(datos.descripcion, 'Descripción', MOTIVO_MAXIMO),
    });
  }

  /** El costo de un activo de saldo inicial: lo que costó, fechado el día de corte. Siempre suma. */
  static deSaldoInicial(entrada: {
    empresaId: Identificador<'Empresa'>;
    activoId: string;
    fecha: string;
    montoCentavos: number;
  }): Costo {
    return new Costo({
      ...PROPIEDADES_INICIALES,
      ...entrada,
      id: Identificador.nuevo(),
      origen: 'saldo_inicial',
      claseDeCosto: 'adquisicion',
      documentoDeCompraId: null,
      lineaDeDocumentoId: null,
      aplicaAlLibroFiscal: true,
      motivoFueraDelLibroFiscal: null,
      descripcion: 'Saldo inicial',
    });
  }

  /** El costo acumulado que trae la orden de otro módulo (la plantación en formación): una sola suma, ya fechada. */
  static deOtroModulo(entrada: {
    empresaId: Identificador<'Empresa'>;
    activoId: string;
    fecha: string;
    montoCentavos: number;
    descripcion: string;
  }): Costo {
    if (!Number.isInteger(entrada.montoCentavos) || entrada.montoCentavos <= 0)
      throw new CostoInvalido('El costo que trae otro módulo es mayor que cero.');
    return new Costo({
      ...PROPIEDADES_INICIALES,
      ...entrada,
      id: Identificador.nuevo(),
      origen: 'de_otro_modulo',
      claseDeCosto: 'construccion',
      documentoDeCompraId: null,
      lineaDeDocumentoId: null,
      aplicaAlLibroFiscal: true,
      motivoFueraDelLibroFiscal: null,
      descripcion: textoLimitado(entrada.descripcion, 'Descripción', MOTIVO_MAXIMO),
    });
  }

  static reconstruir(propiedades: PropiedadesDeCosto): Costo {
    return new Costo(propiedades);
  }

  /** Corrige el monto y la fecha del costo de un saldo inicial (con la carga abierta y sin cierres). */
  corregirSaldoInicial({ montoCentavos, fecha }: { montoCentavos: number; fecha: string }): void {
    if (this.propiedades.origen !== 'saldo_inicial')
      throw new CostoInvalido('Solo el costo de un saldo inicial se corrige así.');
    this.propiedades = { ...this.propiedades, montoCentavos, fecha };
  }

  /**
   * Dice a qué gasto va un costo de bien de control que aún no lo tiene (CT-ORI-g); para cambiarlo se anula y se registra
   * otra vez.
   * @throws CostoInvalido si no es vigente o ya tiene concepto.
   */
  completarConcepto(conceptoDeGastoId: string): void {
    const { estado, origen, conceptoDeGastoId: actual } = this.propiedades;
    if (estado !== 'vigente' || !['linea_de_compra', 'manual'].includes(origen) || actual)
      throw new CostoInvalido('Solo se completa el concepto de un costo vigente que no lo tiene.');
    this.propiedades = { ...this.propiedades, conceptoDeGastoId };
  }

  /**
   * Anula el costo con su motivo; la fila se queda como rastro.
   * @throws CostoNoAnulable si ya está anulado, es el saldo inicial o es de una división.
   * @throws CostoInvalido si falta el motivo.
   */
  anular(entrada: { motivo: string; usuarioId: string; ahora: Date }): void {
    this.exigirAnulable();
    this.marcarAnulado(entrada);
  }

  /** Anula el costo que llegó de una salida de Inventarios: solo lo hace la anulación de esa salida. */
  anularPorSalidaDeInventario(entrada: { motivo: string; usuarioId: string; ahora: Date }): void {
    if (this.propiedades.origen !== 'inventario' || this.propiedades.estado === 'anulado')
      throw new CostoNoAnulable('Solo el costo vigente de una salida de Inventarios se anula con ella.');
    this.marcarAnulado(entrada);
  }

  /** Anula el costo de una división: solo lo hace la anulación de la división. */
  anularPorDivision(entrada: { motivo: string; usuarioId: string; ahora: Date }): void {
    if (this.propiedades.origen !== 'division' || this.propiedades.estado === 'anulado')
      throw new CostoNoAnulable('Solo el costo vigente de una división se anula con ella.');
    this.marcarAnulado(entrada);
  }

  private marcarAnulado(entrada: { motivo: string; usuarioId: string; ahora: Date }): void {
    const motivo = textoLimitado(entrada.motivo, 'Motivo', MOTIVO_MAXIMO);
    if (!motivo) throw new CostoInvalido('Escriba el motivo de la anulación.');
    const anulado = { estado: 'anulado', anuladoEn: entrada.ahora, anuladoPor: entrada.usuarioId } as const;
    this.propiedades = { ...this.propiedades, ...anulado, motivoDeAnulacion: motivo };
  }

  /** @throws CostoNoAnulable si ya está anulado, es el saldo inicial o es de una división. */
  exigirAnulable(): void {
    if (this.propiedades.estado === 'anulado') throw new CostoNoAnulable('El costo ya está anulado.');
    const { origen } = this.propiedades;
    if (origen === 'saldo_inicial')
      throw new CostoNoAnulable('El costo del saldo inicial se corrige en Saldos iniciales.');
    if (origen === 'division') throw new CostoNoAnulable('El costo de una división se deshace anulando la división.');
    if (origen === 'inventario')
      throw new CostoNoAnulable('El costo de una salida de Inventarios se deshace anulando la salida allá.');
  }

  instantanea(): Readonly<PropiedadesDeCosto> {
    return { ...this.propiedades };
  }
}
