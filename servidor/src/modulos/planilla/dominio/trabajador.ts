import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { ContextoDelTercero, DatosDeTrabajador, DeclaracionDeMayoria } from './datos-de-trabajador.js';
import { MayoriaDeEdadRequerida } from './errores-de-trabajador.js';
import { tieneDatosIncompletos, validarDatosDeTrabajador } from './reglas-de-trabajador.js';

export type TrabajadorId = Identificador<'Trabajador'>;

/** Quién cambió la cuenta bancaria y cuándo (aviso de cuenta reciente al pagar, S1). */
export interface CambioDeCuenta {
  en: Date;
  por: string;
}

export interface PropiedadesDeTrabajador extends DatosDeTrabajador {
  id: TrabajadorId;
  empresaId: Identificador<'Empresa'>;
  /** Solo si no se conoce la fecha de nacimiento; no se reescribe nunca. */
  declaracionDeMayoria: DeclaracionDeMayoria | null;
  cuentaCambiada: CambioDeCuenta | null;
  datosIncompletos: boolean;
  /** Desde cuándo faltan datos (fecha del día en que se detectó). */
  incompletoDesde: string | null;
  /** Falso cuando no tiene relación vigente; lo mantiene el caso de uso. */
  activo: boolean;
}

/** Lo que hace falta para dar de alta. */
export interface AltaDeTrabajador {
  datos: DatosDeTrabajador;
  contexto: ContextoDelTercero;
  /** La del usuario que verificó que la persona es mayor de edad; solo vale sin fecha de nacimiento. */
  declaracion: DeclaracionDeMayoria | null;
  /** Hoy, `AAAA-MM-DD`, y el instante exacto. */
  hoy: string;
  ahora: Date;
  /** Quién da el alta, para marcar la cuenta bancaria nueva. */
  usuarioId: string;
}

/** Lo que hace falta para cambiar la ficha. */
export interface CambioDeTrabajador {
  datos: DatosDeTrabajador;
  contexto: ContextoDelTercero;
  hoy: string;
  ahora: Date;
  usuarioId: string;
}

const llaveDeCuenta = (cuenta: DatosDeTrabajador['cuenta']): string =>
  cuenta ? [cuenta.banco, cuenta.tipoDeCuenta, cuenta.numeroDeCuenta].join('|') : '';

const mismaCuenta = (a: DatosDeTrabajador['cuenta'], b: DatosDeTrabajador['cuenta']): boolean =>
  llaveDeCuenta(a) === llaveDeCuenta(b);

/**
 * La ficha laboral de una persona en la empresa (`docs/modulos/diseno-planilla.md` §5.8, §21.5 y §22). Sus reglas van
 * aquí; lo que depende de otros datos (el tercero, el municipio, la localidad, el grupo) lo revisan los casos de uso.
 * La persona, la localidad y el grupo no cambian por esta vía: la localidad y el grupo son los de la condición vigente.
 */
export class Trabajador extends Entidad<TrabajadorId> {
  private constructor(private propiedades: PropiedadesDeTrabajador) {
    super(propiedades.id);
  }

  /** @throws MayoriaDeEdadRequerida si no hay fecha de nacimiento ni declaración de mayoría de edad. */
  static crear(empresaId: Identificador<'Empresa'>, alta: AltaDeTrabajador): Trabajador {
    const datos = validarDatosDeTrabajador(alta.datos, alta.contexto);
    if (datos.fechaDeNacimiento === null && alta.declaracion === null) throw new MayoriaDeEdadRequerida();
    const incompleto = tieneDatosIncompletos(datos, alta.contexto);
    return new Trabajador({
      ...datos,
      id: Identificador.nuevo(),
      empresaId,
      declaracionDeMayoria: datos.fechaDeNacimiento === null ? alta.declaracion : null,
      cuentaCambiada: datos.cuenta ? { en: alta.ahora, por: alta.usuarioId } : null,
      datosIncompletos: incompleto,
      incompletoDesde: incompleto ? alta.hoy : null,
      activo: true,
    });
  }

  static reconstruir(propiedades: PropiedadesDeTrabajador): Trabajador {
    return new Trabajador(propiedades);
  }

  /** Cambia la ficha (todo menos la persona, la localidad, el grupo y la declaración de mayoría de edad). */
  cambiarDatos(cambio: CambioDeTrabajador): void {
    const actual = this.propiedades;
    const datos = validarDatosDeTrabajador(
      {
        ...cambio.datos,
        terceroId: actual.terceroId,
        localidadId: actual.localidadId,
        grupoDePagoId: actual.grupoDePagoId,
      },
      cambio.contexto,
    );
    if (datos.fechaDeNacimiento === null && actual.declaracionDeMayoria === null) throw new MayoriaDeEdadRequerida();
    const cuentaCambiada = mismaCuenta(actual.cuenta, datos.cuenta)
      ? actual.cuentaCambiada
      : datos.cuenta && { en: cambio.ahora, por: cambio.usuarioId };
    this.propiedades = { ...actual, ...datos, cuentaCambiada: cuentaCambiada ?? null };
    this.revisarDatosIncompletos(cambio.contexto, cambio.hoy);
  }

  /** Vuelve a revisar si faltan datos (p. ej. cuando el DPI se agregó en Terceros). */
  revisarDatosIncompletos(contexto: ContextoDelTercero, hoy: string): void {
    const incompleto = tieneDatosIncompletos(this.propiedades, contexto);
    const desde = incompleto ? (this.propiedades.incompletoDesde ?? hoy) : null;
    this.propiedades = { ...this.propiedades, datosIncompletos: incompleto, incompletoDesde: desde };
  }

  /** La localidad y el grupo de la condición vigente (el alcance de la ficha). */
  ubicar(ubicacion: { localidadId: string; grupoDePagoId: string }): void {
    this.propiedades = { ...this.propiedades, ...ubicacion };
  }

  marcarActivo(activo: boolean): void {
    this.propiedades = { ...this.propiedades, activo };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeTrabajador> {
    return { ...this.propiedades };
  }
}
