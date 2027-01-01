import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import { InicioInvalido } from './errores.js';
import { MascaraDeCuentas } from './mascara-de-cuentas.js';

export const CASOS_DE_INICIO = ['desde_la_carga', 'posterior'] as const;
export type CasoDeInicio = (typeof CASOS_DE_INICIO)[number];

/** Quienes firman los estados financieros y el Libro de Inventarios (C. Com. art. 374). */
export interface FirmantesDelInicio {
  firmaRepresentante: string | null;
  firmaContador: string | null;
  registroDelContador: string | null;
}

/** Lo que el usuario escribe del inicio de la contabilidad. */
export interface DatosDeInicio extends FirmantesDelInicio {
  /** `AAAA-MM-DD`. */
  fecha: string;
  caso: CasoDeInicio;
  mascara: string;
  plantilla: string | null;
}

/** Cuándo y quién armó las aperturas de los módulos; nulos mientras no estén armadas. */
export interface ConstanciaDeApertura {
  iniciadaEn: Date | null;
  iniciadaPor: string | null;
  /** Las claves de los módulos que respondieron al armar: un módulo activo sin saldos no arma partida. */
  modulosDeLaApertura: string[] | null;
}

export interface PropiedadesDeInicio extends DatosDeInicio, ConstanciaDeApertura {
  /** Cada vez que se armaron las aperturas; cancelarlas no lo borra. */
  armadasEn: Date[];
  empresaId: Identificador<'Empresa'>;
}

const SIN_APERTURA: ConstanciaDeApertura = { iniciadaEn: null, iniciadaPor: null, modulosDeLaApertura: null };

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function textoOpcional(texto: string | null, campo: string, maximo: number): string | null {
  const limpio = texto?.trim();
  if (!limpio) return null;
  if (limpio.length > maximo) throw new InicioInvalido(`"${campo}" admite hasta ${maximo} caracteres.`);
  return limpio;
}

/** El contador se escribe con su registro, o ninguno de los dos. */
function firmantesValidos(datos: FirmantesDelInicio): FirmantesDelInicio {
  const firmaContador = textoOpcional(datos.firmaContador, 'Contador', 150);
  const registroDelContador = textoOpcional(datos.registroDelContador, 'Registro del contador', 30);
  if ((firmaContador === null) !== (registroDelContador === null))
    throw new InicioInvalido('Escriba el nombre del contador y su número de registro, o ninguno de los dos.');
  return {
    firmaRepresentante: textoOpcional(datos.firmaRepresentante, 'Representante', 150),
    firmaContador,
    registroDelContador,
  };
}

function datosValidos(datos: DatosDeInicio): DatosDeInicio {
  if (!FECHA.test(datos.fecha)) throw new InicioInvalido('La fecha de inicio es inválida.');
  return {
    ...datos,
    ...firmantesValidos(datos),
    mascara: MascaraDeCuentas.desde(datos.mascara).texto,
    plantilla: textoOpcional(datos.plantilla, 'Plantilla', 60),
  };
}

/** Desde cuándo lleva contabilidad la empresa y con qué máscara de códigos. Una fila por empresa. */
export class InicioContable {
  private constructor(private propiedades: PropiedadesDeInicio) {}

  /** @throws InicioInvalido o MascaraInvalida si un dato no cumple. */
  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeInicio): InicioContable {
    return new InicioContable({ ...datosValidos(datos), empresaId, ...SIN_APERTURA, armadasEn: [] });
  }

  static reconstruir(propiedades: PropiedadesDeInicio): InicioContable {
    return new InicioContable(propiedades);
  }

  /** @throws InicioInvalido o MascaraInvalida si un dato no cumple. */
  cambiarDatos(datos: DatosDeInicio): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Deja constancia de que las aperturas de los módulos ya están armadas. */
  marcarIniciada(constancia: { en: Date; por: string; modulos: readonly string[] }): void {
    const { en, por, modulos } = constancia;
    this.propiedades = {
      ...this.propiedades,
      iniciadaEn: en,
      iniciadaPor: por,
      modulosDeLaApertura: [...modulos],
      armadasEn: [...this.propiedades.armadasEn, en],
    };
  }

  /** Las aperturas se cancelaron (se reabrió la carga o cambió el inicio): quedan por armar otra vez. */
  desmarcarIniciada(): void {
    this.propiedades = { ...this.propiedades, ...SIN_APERTURA };
  }

  get tieneLaAperturaArmada(): boolean {
    return this.propiedades.iniciadaEn !== null;
  }

  /** Cuándo se armaron las aperturas; `null` si están por armar. */
  get armadaEn(): Date | null {
    return this.propiedades.iniciadaEn;
  }

  /** Todas las veces que se armaron, también las canceladas después. */
  get armados(): readonly Date[] {
    return this.propiedades.armadasEn;
  }

  /** Los módulos que respondieron al armar; vacío sin apertura armada. */
  get modulosDeLaApertura(): ReadonlySet<string> {
    return new Set(this.propiedades.modulosDeLaApertura);
  }

  get mascara(): MascaraDeCuentas {
    return MascaraDeCuentas.desde(this.propiedades.mascara);
  }

  get fecha(): string {
    return this.propiedades.fecha;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeInicio> {
    return { ...this.propiedades };
  }
}
