import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { anulado, type AnulacionDeRegistro, type MarcasDeAnulacion } from './anulacion-de-registro.js';
import { RegistroDiarioInvalido } from './errores-de-registro-diario.js';

export const MAXIMO_DE_HUEVOS = 1_000_000;
/** Cabe en numeric(12,2). */
const KILOS = /^\d{1,10}(\.\d{1,2})?$/;

/** Lo propio del registro; las muertes del día van al libro del lote. Nulo: no se anotó; 0: no pusieron. */
export interface CapturaDelDia {
  fecha: string;
  huevosBuenos: number | null;
  huevosSucios: number | null;
  huevosRotos: number | null;
  alimentoKg: string | null;
  observaciones: string | null;
}

export interface DatosDeRegistroDiario extends CapturaDelDia {
  loteId: string;
  /** La finca del lote ese día. */
  localidadId: string;
  claveDeCaptura: string;
}

export interface PropiedadesDeRegistroDiario extends DatosDeRegistroDiario, MarcasDeAnulacion {
  id: Identificador<'RegistroDiario'>;
  empresaId: Identificador<'Empresa'>;
}

export const anotaHuevos = ({ huevosBuenos, huevosSucios, huevosRotos }: CapturaDelDia): boolean =>
  [huevosBuenos, huevosSucios, huevosRotos].some((huevos) => huevos !== null);

function exigirHuevos({ huevosBuenos, huevosSucios, huevosRotos }: CapturaDelDia): void {
  for (const huevos of [huevosBuenos, huevosSucios, huevosRotos])
    if (huevos !== null && (!Number.isInteger(huevos) || huevos < 0 || huevos > MAXIMO_DE_HUEVOS))
      throw new RegistroDiarioInvalido('Los huevos van de 0 a 1,000,000, sin decimales.');
}

function exigirAlimentoYObservaciones({ alimentoKg, observaciones }: CapturaDelDia): void {
  if (alimentoKg !== null && !(KILOS.test(alimentoKg) && Number(alimentoKg) > 0))
    throw new RegistroDiarioInvalido('El alimento debe ser mayor que cero, con hasta dos decimales.');
  if (observaciones !== null && (observaciones.length < 1 || observaciones.length > 300))
    throw new RegistroDiarioInvalido('Las observaciones llevan de 1 a 300 caracteres.');
}

function exigirDatos(datos: CapturaDelDia): void {
  exigirHuevos(datos);
  exigirAlimentoYObservaciones(datos);
  const { alimentoKg, observaciones } = datos;
  if (!anotaHuevos(datos) && alimentoKg === null && observaciones === null)
    throw new RegistroDiarioInvalido('Anote huevos, alimento o una observación.');
}

const mismoNumero = (uno: string | null, otro: string | null): boolean =>
  uno === otro || (uno !== null && otro !== null && Number(uno) === Number(otro));

/** Lo anotado de un lote en una recogida. Varias el mismo día se suman; no se corrige en el sitio: se anula. */
export class RegistroDiario extends Entidad<Identificador<'RegistroDiario'>> {
  private constructor(private propiedades: PropiedadesDeRegistroDiario) {
    super(propiedades.id);
  }

  /** @throws RegistroDiarioInvalido si no hay ningún dato o alguno no sirve. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: DatosDeRegistroDiario): RegistroDiario {
    exigirDatos(datos);
    const marcas = { estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null } as const;
    return new RegistroDiario({ ...datos, ...marcas, empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeRegistroDiario): RegistroDiario {
    return new RegistroDiario(propiedades);
  }

  /** Si un reintento con la misma clave dice lo mismo que lo guardado. */
  coincideCon(captura: CapturaDelDia & { loteId: string }): boolean {
    const campos = ['loteId', 'fecha', 'huevosBuenos', 'huevosSucios', 'huevosRotos', 'observaciones'] as const;
    return (
      campos.every((campo) => this.propiedades[campo] === captura[campo]) &&
      mismoNumero(this.propiedades.alimentoKg, captura.alimentoKg)
    );
  }

  /** @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve. */
  anular(anulacion: AnulacionDeRegistro): void {
    this.propiedades = anulado(this.propiedades, anulacion, 'La anotación');
  }

  instantanea(): Readonly<PropiedadesDeRegistroDiario> {
    return { ...this.propiedades };
  }
}
