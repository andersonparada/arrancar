import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirPrefijoSinPalabrasProhibidas } from './titulo-permitido.js';

export type NumeracionId = Identificador<'NumeracionDeControl'>;
export type DocumentoNumerado = 'venta' | 'recibo_de_pago' | 'recibo_de_cobro';

export const DOCUMENTOS_NUMERADOS: readonly DocumentoNumerado[] = ['venta', 'recibo_de_pago', 'recibo_de_cobro'];

/** De 2 a 6 letras mayúsculas o dígitos, sin guion (el formato lo pone al imprimir) y sin imitar una serie FEL de 8. */
const FORMA_DEL_PREFIJO = /^[A-Z0-9]{2,6}$/;

/** Lo que el usuario escribe de una numeración de control. El documento y la forma no cambian nunca. */
export interface DatosDeNumeracion {
  nombre: string;
  documento: DocumentoNumerado;
  formaId: string | null;
  cajaId: string | null;
  prefijo: string;
  activa: boolean;
}

export interface PropiedadesDeNumeracion extends DatosDeNumeracion {
  id: NumeracionId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato de la numeración de control no cumple sus reglas. */
export class NumeracionInvalida extends DatoInvalido {
  readonly codigo = 'numeracion_invalida';
}

/** El prefijo no tiene la forma pedida (2 a 6 letras o dígitos). */
export class PrefijoInvalido extends DatoInvalido {
  readonly codigo = 'prefijo_invalido';
}

/** Con documentos ya emitidos solo se cambian el nombre y si está activa: lo impreso no se reescribe (§25.5). */
export class NumeracionUsada extends ReglaDeNegocioInfringida {
  readonly codigo = 'numeracion_en_uso';
}

/** El prefijo en mayúsculas y sin espacios en las puntas, ya revisado. */
export function prefijoValido(texto: string): string {
  const prefijo = texto.trim().toUpperCase();
  if (!FORMA_DEL_PREFIJO.test(prefijo)) {
    throw new PrefijoInvalido('El prefijo lleva de 2 a 6 letras o dígitos, sin espacios ni guiones.');
  }
  exigirPrefijoSinPalabrasProhibidas(prefijo);
  return prefijo;
}

function nombreValido(texto: string): string {
  const nombre = texto.trim();
  if (nombre.length < 1 || nombre.length > 80) throw new NumeracionInvalida('El nombre lleva de 1 a 80 caracteres.');
  return nombre;
}

function datosValidos(datos: DatosDeNumeracion): DatosDeNumeracion {
  if ((datos.documento === 'venta') !== (datos.formaId !== null)) {
    throw new NumeracionInvalida('Solo la numeración de ventas lleva forma, y la lleva siempre.');
  }
  return { ...datos, nombre: nombreValido(datos.nombre), prefijo: prefijoValido(datos.prefijo) };
}

/** Lo que se puede cambiar de una numeración ya creada. */
export interface CambioDeNumeracion {
  nombre: string;
  prefijo: string;
  cajaId: string | null;
}

/** Numeración de control de la empresa: prefijo y correlativo de lo que se entrega a un tercero (§25). */
export class NumeracionDeControl extends Entidad<NumeracionId> {
  private constructor(private propiedades: PropiedadesDeNumeracion) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeNumeracion): NumeracionDeControl {
    return new NumeracionDeControl({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeNumeracion): NumeracionDeControl {
    return new NumeracionDeControl(propiedades);
  }

  /**
   * @throws NumeracionUsada si ya tiene documentos y se cambia el prefijo o la caja.
   */
  cambiar(cambio: CambioDeNumeracion, { enUso }: { enUso: boolean }): void {
    const nuevos = datosValidos({ ...this.propiedades, ...cambio });
    const { prefijo, cajaId } = this.propiedades;
    if (enUso && (nuevos.prefijo !== prefijo || nuevos.cajaId !== cajaId)) {
      throw new NumeracionUsada('La numeración ya tiene documentos: para cambiar el prefijo o la caja, reemplácela.');
    }
    this.propiedades = { ...this.propiedades, ...nuevos };
  }

  /** Inactiva o reactiva; no depende de si tiene documentos. */
  cambiarActiva(activa: boolean): void {
    this.propiedades = { ...this.propiedades, activa };
  }

  /** La numeración que la sustituye: mismo documento, forma y caja, con otro prefijo y nombre; la vieja se inactiva aparte. */
  sustituirCon(reemplazo: { prefijo: string; nombre: string }): NumeracionDeControl {
    const { empresaId, documento, formaId, cajaId } = this.propiedades;
    return NumeracionDeControl.crear(empresaId, { ...reemplazo, documento, formaId, cajaId, activa: true });
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeNumeracion> {
    return { ...this.propiedades };
  }
}
