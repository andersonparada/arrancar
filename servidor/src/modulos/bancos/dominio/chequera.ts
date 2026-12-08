import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { ChequeraDemasiadoGrande } from './errores.js';
import { ChequeraDeAperturaSinFormato } from './errores-de-impresion.js';
import {
  conFormatoAsignado,
  conPruebaConfirmada,
  enOtraVersion,
  sinAjusteFino,
  type AjusteFinoDeLaChequera,
  type FormatoDeLaChequera,
} from './formato-de-la-chequera.js';
import type { PruebaConfirmada } from './prueba-confirmada.js';

import { ChequeraInvalida } from './chequera-invalida.js';

export { ChequeraInvalida };
export type { FormatoDeLaChequera } from './formato-de-la-chequera.js';

export type ChequeraId = Identificador<'Chequera'>;

/** Lo que el usuario puede escribir de una chequera. */
export interface DatosDeChequera {
  cuentaBancariaId: string;
  serie: string | null;
  desde: number;
  hasta: number;
}

export interface PropiedadesDeChequera extends DatosDeChequera, FormatoDeLaChequera, AjusteFinoDeLaChequera {
  id: ChequeraId;
  empresaId: Identificador<'Empresa'>;
  activa: boolean;
  /** La que crea el sistema para los cheques de la carga inicial: solo tiene los que se cargan y nunca está activa. */
  deApertura: boolean;
}

const SIN_FORMATO = {
  formatoDeChequeId: null,
  plantillaDeCheque: null,
  versionDePlantilla: null,
  ajusteDeFormato: {},
  huellaProbada: null,
  probadoPor: null,
  probadoEn: null,
} as const;

/** Una serie en blanco cuenta como sin serie. */
function serieNormalizada(serie: string | null): string | null {
  const limpia = serie?.trim() ?? '';
  return limpia ? limpia : null;
}

function datosValidos(datos: DatosDeChequera, maximo: number): DatosDeChequera {
  if (!Number.isInteger(datos.desde) || datos.desde <= 0) {
    throw new ChequeraInvalida('El número inicial debe ser un entero mayor que cero.');
  }
  if (!Number.isInteger(datos.hasta) || datos.hasta < datos.desde) {
    throw new ChequeraInvalida('El número final debe ser un entero mayor o igual que el inicial.');
  }
  const cantidad = datos.hasta - datos.desde + 1;
  if (cantidad > maximo) throw new ChequeraDemasiadoGrande(maximo);
  return { ...datos, serie: serieNormalizada(datos.serie) };
}

/**
 * Rango de cheques (de `desde` a `hasta`, en una serie opcional) de una cuenta
 * bancaria. Al crearla, el caso de uso inserta todos sus cheques como
 * disponibles. No se borra: se inactiva o se reactiva.
 */
export class Chequera extends Entidad<ChequeraId> {
  private constructor(private propiedades: PropiedadesDeChequera) {
    super(propiedades.id);
  }

  /** @throws ChequeraInvalida si el rango no es válido; ChequeraDemasiadoGrande si excede el máximo configurado. */
  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeChequera, maximoDeCheques: number): Chequera {
    return new Chequera({
      ...datosValidos(datos, maximoDeCheques),
      empresaId,
      id: Identificador.nuevo(),
      activa: true,
      deApertura: false,
      ...SIN_FORMATO,
    });
  }

  /**
   * La chequera de apertura de una serie: la crea el sistema al cargar el primer cheque de la carga inicial. Nace
   * inactiva y con solo ese número; el rango lo mantiene quien carga cheques.
   */
  static deApertura(
    empresaId: Identificador<'Empresa'>,
    datos: { cuentaBancariaId: string; serie: string | null; numero: number },
  ): Chequera {
    const { cuentaBancariaId, serie, numero } = datos;
    return new Chequera({
      cuentaBancariaId,
      serie: serieNormalizada(serie),
      desde: numero,
      hasta: numero,
      empresaId,
      id: Identificador.nuevo(),
      activa: false,
      deApertura: true,
      ...SIN_FORMATO,
    });
  }

  static reconstruir(propiedades: PropiedadesDeChequera): Chequera {
    return new Chequera(propiedades);
  }

  /**
   * Elige cómo se imprimen sus cheques. Un formato guardado o una plantilla, no los dos; la chequera de la carga inicial
   * nunca se imprime. Con plantilla, el servidor fija su versión (S-5). Quien cambia a otra base vacía el ajuste fino
   * con `vaciarAjusteFino`.
   * @throws ChequeraInvalida si pide los dos o una plantilla sin versión; ChequeraDeAperturaSinFormato si es de la carga inicial.
   */
  asignarFormato(formato: FormatoDeLaChequera, versionDePlantilla: number | null = null): void {
    this.exigirQueSeImprima();
    this.propiedades = { ...this.propiedades, ...conFormatoAsignado(this.propiedades, formato, versionDePlantilla) };
  }

  /** Guarda el ajuste fino (ya revisado por quien llama); `{}` lo quita. */
  ajustarFormato(ajuste: Record<string, unknown>): void {
    this.exigirQueSeImprima();
    this.propiedades = { ...this.propiedades, ajusteDeFormato: ajuste };
  }

  /** Quita el ajuste fino y la prueba que se hizo con él. */
  vaciarAjusteFino(): void {
    this.propiedades = { ...this.propiedades, ...sinAjusteFino(this.propiedades) };
  }

  /** Pasa a otra versión de la base directa. */
  adoptarVersionDePlantilla(version: number): void {
    this.propiedades = { ...this.propiedades, ...enOtraVersion(this.propiedades, version) };
  }

  /** La prueba de alineación de esta chequera quedó bien para esta huella. */
  marcarProbada(prueba: PruebaConfirmada): void {
    this.exigirQueSeImprima();
    this.propiedades = { ...this.propiedades, ...conPruebaConfirmada(this.propiedades, prueba) };
  }

  private exigirQueSeImprima(): void {
    if (this.propiedades.deApertura) throw new ChequeraDeAperturaSinFormato();
  }

  /** El formato con que se imprime, o `null` si todavía no tiene. */
  get formato(): FormatoDeLaChequera {
    const { formatoDeChequeId, plantillaDeCheque } = this.propiedades;
    return { formatoDeChequeId, plantillaDeCheque };
  }

  /** `true` si lleva un ajuste fino propio. */
  get tieneAjusteFino(): boolean {
    return Object.keys(this.propiedades.ajusteDeFormato).length > 0;
  }

  inactivar(): void {
    this.propiedades = { ...this.propiedades, activa: false };
  }

  reactivar(): void {
    this.propiedades = { ...this.propiedades, activa: true };
  }

  get estaActiva(): boolean {
    return this.propiedades.activa;
  }

  get esDeApertura(): boolean {
    return this.propiedades.deApertura;
  }

  /** Cómo se nombra en un mensaje: «de la carga inicial» o su serie y rango. */
  get descripcion(): string {
    if (this.propiedades.deApertura) return 'de la carga inicial';
    const { serie, desde, hasta } = this.propiedades;
    return `${serie ?? ''}${desde}-${hasta}`;
  }

  /** Todos los números del rango, de `desde` a `hasta`. */
  get numeros(): number[] {
    const { desde, hasta } = this.propiedades;
    return Array.from({ length: hasta - desde + 1 }, (_, indice) => desde + indice);
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeChequera> {
    return { ...this.propiedades };
  }
}
