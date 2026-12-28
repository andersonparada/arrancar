import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esFechaIso } from './fecha-iso.js';

export type AsuetoDeEmpresaId = Identificador<'AsuetoDeEmpresa'>;

export type RepeticionDeAsueto = 'anual' | 'unica';

/** Lo que el usuario puede escribir de un asueto de la empresa. */
export interface DatosDeAsuetoDeEmpresa {
  /** `null`: rige en todas las localidades de la empresa. */
  localidadId: string | null;
  nombre: string;
  repeticion: RepeticionDeAsueto;
  mes: number | null;
  dia: number | null;
  fecha: string | null;
  medioDia: boolean;
  activo: boolean;
}

export interface PropiedadesDeAsuetoDeEmpresa extends DatosDeAsuetoDeEmpresa {
  id: AsuetoDeEmpresaId;
  empresaId: Identificador<'Empresa'>;
  /** En uno inactivado que ya se usó: sigue valiendo para las fechas anteriores. */
  inactivoDesde: string | null;
}

/** Un dato del asueto de la empresa no cumple sus reglas. */
export class AsuetoDeEmpresaInvalido extends DatoInvalido {
  readonly codigo = 'asueto_de_empresa_invalido';
}

/** Ya se pagó: eliminarlo o moverlo dejaría lo pagado sin respaldo. */
export class AsuetoDeEmpresaUsado extends ReglaDeNegocioInfringida {
  readonly codigo = 'asueto_de_empresa_usado';

  constructor() {
    super('Ya se pagó en una planilla: inactívelo para que no se repita.');
  }
}

/** Un año que no es bisiesto: un asueto que se repite cada año no cae en un 29 de febrero. */
const ANIO_COMUN = 2023;

function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new AsuetoDeEmpresaInvalido(`Escriba "${campo}".`);
  if (limpio.length > 80) throw new AsuetoDeEmpresaInvalido(`"${campo}" admite hasta 80 caracteres.`);
  return limpio;
}

function exigirDiaDelAnio({ mes, dia, fecha }: DatosDeAsuetoDeEmpresa): void {
  if (mes === null || dia === null) throw new AsuetoDeEmpresaInvalido('Un asueto anual lleva su mes y su día.');
  if (fecha !== null) throw new AsuetoDeEmpresaInvalido('Un asueto anual no lleva fecha: lleva mes y día.');
  const mesTexto = String(mes).padStart(2, '0');
  const diaTexto = String(dia).padStart(2, '0');
  if (!esFechaIso(`${ANIO_COMUN}-${mesTexto}-${diaTexto}`)) {
    throw new AsuetoDeEmpresaInvalido(`El ${dia}/${mes} no es un día del año que se repita cada año.`);
  }
}

function exigirFechaUnica({ mes, dia, fecha }: DatosDeAsuetoDeEmpresa): void {
  if (fecha === null || !esFechaIso(fecha))
    throw new AsuetoDeEmpresaInvalido('Un asueto de una sola fecha lleva su fecha.');
  if (mes !== null || dia !== null)
    throw new AsuetoDeEmpresaInvalido('Un asueto de una sola fecha no lleva mes ni día.');
}

/** El nombre limpio y la fecha coherente con la repetición. */
function datosValidos(datos: DatosDeAsuetoDeEmpresa): DatosDeAsuetoDeEmpresa {
  if (datos.repeticion === 'anual') exigirDiaDelAnio(datos);
  else exigirFechaUnica(datos);
  return { ...datos, nombre: textoObligatorio(datos.nombre, 'Nombre') };
}

/**
 * El asueto que la empresa concede por su cuenta (no es de ley), pagado como asueto: de todas sus localidades o de una.
 * Se repite cada año (mes y día) o cae en una fecha concreta; la de fecha concreta no quita la anual.
 */
export class AsuetoDeEmpresa extends Entidad<AsuetoDeEmpresaId> {
  private constructor(private propiedades: PropiedadesDeAsuetoDeEmpresa) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeAsuetoDeEmpresa): AsuetoDeEmpresa {
    return new AsuetoDeEmpresa({ ...datosValidos(datos), empresaId, id: Identificador.nuevo(), inactivoDesde: null });
  }

  static reconstruir(propiedades: PropiedadesDeAsuetoDeEmpresa): AsuetoDeEmpresa {
    return new AsuetoDeEmpresa(propiedades);
  }

  cambiarDatos(datos: DatosDeAsuetoDeEmpresa): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** ¿El cambio mueve cuándo, dónde o cuánto se concede? Lo ya pagado no admite ese cambio. */
  cambiaCuandoODonde(datos: DatosDeAsuetoDeEmpresa): boolean {
    const nuevos = datosValidos(datos);
    const campos = ['localidadId', 'repeticion', 'mes', 'dia', 'fecha', 'medioDia'] as const;
    return campos.some((campo) => this.propiedades[campo] !== nuevos[campo]);
  }

  /** Desde cuándo deja de valer uno ya usado; `null` si está activo o nunca se usó. */
  dejarDeValerDesde(fecha: string | null): void {
    this.propiedades = { ...this.propiedades, inactivoDesde: fecha };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeAsuetoDeEmpresa> {
    return { ...this.propiedades };
  }
}
