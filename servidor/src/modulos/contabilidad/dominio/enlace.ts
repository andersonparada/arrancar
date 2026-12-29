import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import type { Cuenta, CuentaId } from './cuenta.js';
import { CuentaInactiva, CuentaNoEsDeDetalle, EnlaceInvalido } from './errores.js';
import { DEFINICIONES_DE_ROLES, type DefinicionDeRol } from './roles-de-enlace.js';
import { NOMBRES_DE_RUBRO, type Rubro } from './rubros.js';

const RUBROS_DE_INGRESOS: readonly Rubro[] = ['ingresos_ordinarios', 'otros_ingresos', 'ingresos_financieros'];

export type EnlaceId = Identificador<'Enlace'>;

export interface PropiedadesDeEnlace {
  id: EnlaceId;
  empresaId: Identificador<'Empresa'>;
  rol: RolDeCuenta;
  /** El id del registro del otro módulo (o la regla de retención); nulo = rige para todas las llaves del rol. */
  llave: string | null;
  /** El nombre con que se mostró al enlazar, para la pantalla si el registro ya no existe. */
  llaveNombre: string | null;
  cuentaId: CuentaId;
}

/** Lo que se escribe de un enlace: el rol, su llave con el nombre que la acompaña y la cuenta. */
export interface DatosDeEnlace {
  rol: RolDeCuenta;
  llave: { id: string; nombre: string } | null;
  cuenta: Cuenta;
}

/** Qué cuenta contable cumple un rol de sistema (con su llave, si el rol la lleva) en una empresa. */
export class Enlace extends Entidad<EnlaceId> {
  private constructor(private propiedades: PropiedadesDeEnlace) {
    super(propiedades.id);
  }

  /** @throws EnlaceInvalido, CuentaNoEsDeDetalle o CuentaInactiva si no cumple las reglas. */
  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeEnlace): Enlace {
    Enlace.exigirCoherente(datos);
    return new Enlace({ ...Enlace.propiedadesDe(datos), id: Identificador.nuevo(), empresaId });
  }

  static reconstruir(propiedades: PropiedadesDeEnlace): Enlace {
    return new Enlace(propiedades);
  }

  /**
   * Cambia la cuenta del enlace (y el nombre de la llave); el rol y la llave no cambian. Volver a guardar la misma
   * cuenta no revisa las reglas de `ingresosPorRubro`: un enlace anterior a la regla se sigue importando.
   */
  cambiarCuenta(datos: DatosDeEnlace): void {
    Enlace.exigirCoherente(datos, this.propiedades.cuentaId.valor === datos.cuenta.id.valor);
    const { llaveNombre, cuentaId } = Enlace.propiedadesDe(datos);
    this.propiedades = { ...this.propiedades, llaveNombre, cuentaId };
  }

  /** Si el rol (con esa llave) solo admite cuentas de ciertos rubros. */
  static pideRubro(rol: RolDeCuenta, llave: string | null): boolean {
    const nombrada = llave ? { id: llave, nombre: llave } : null;
    return Enlace.cuentasDe(DEFINICIONES_DE_ROLES[rol], nombrada).soloRubros !== null;
  }

  get rol(): RolDeCuenta {
    return this.propiedades.rol;
  }

  get cuentaId(): CuentaId {
    return this.propiedades.cuentaId;
  }

  instantanea(): Readonly<PropiedadesDeEnlace> {
    return { ...this.propiedades };
  }

  private static propiedadesDe({ rol, llave, cuenta }: DatosDeEnlace) {
    return { rol, llave: llave?.id ?? null, llaveNombre: llave?.nombre ?? null, cuentaId: cuenta.id };
  }

  private static exigirCoherente({ rol, llave, cuenta }: DatosDeEnlace, yaEnlazada = false): void {
    const definicion = DEFINICIONES_DE_ROLES[rol];
    Enlace.exigirLlaveCoherente(definicion, llave);
    if (!cuenta.esDeDetalle) throw new CuentaNoEsDeDetalle('Solo una cuenta de detalle se enlaza a un rol.');
    if (!cuenta.activo)
      throw new CuentaInactiva({ codigo: cuenta.codigo, nombre: cuenta.instantanea().nombre }, 'escrita');
    Enlace.exigirIngresoSiAplica(definicion, { llave, cuenta });
    if (yaEnlazada && definicion.ingresosPorRubro) return;
    Enlace.exigirRubroSiAplica(definicion, { llave, cuenta });
  }

  private static exigirLlaveCoherente(definicion: DefinicionDeRol, llave: DatosDeEnlace['llave']): void {
    if (llave && !definicion.admiteLlave) throw new EnlaceInvalido(`El rol «${definicion.nombre}» no lleva llave.`);
    if (llave && !llave.id.trim()) throw new EnlaceInvalido('La llave del enlace no puede quedar vacía.');
    if (!llave && definicion.llaveObligatoria)
      throw new EnlaceInvalido(`El rol «${definicion.nombre}» se enlaza por llave, sin cuenta general.`);
  }

  /** Un rol que solo recibe ingresos no se enlaza a una cuenta de balance ni de naturaleza deudora. */
  private static exigirIngresoSiAplica(definicion: DefinicionDeRol, datos: Omit<DatosDeEnlace, 'rol'>): void {
    const { nombre, soloIngresos } = Enlace.cuentasDe(definicion, datos.llave);
    if (soloIngresos && !datos.cuenta.esDeIngreso)
      throw new EnlaceInvalido(`El rol ${nombre} solo admite una cuenta de ingresos (de resultados y acreedora).`);
  }

  /** Las de la llave, si las tiene propias; si no, las del rol. */
  private static exigirRubroSiAplica(definicion: DefinicionDeRol, datos: Omit<DatosDeEnlace, 'rol'>): void {
    const { nombre, soloRubros, sinIngresos } = Enlace.cuentasDe(definicion, datos.llave);
    if (sinIngresos && Enlace.esCuentaDeIngresos(datos.cuenta, definicion.ingresosPorRubro))
      throw new EnlaceInvalido(`El rol ${nombre} no admite una cuenta de ingresos.`);
    const { rubro } = datos.cuenta;
    if (!soloRubros || (rubro && soloRubros.includes(rubro))) return;
    const admitidos = soloRubros.map((uno) => NOMBRES_DE_RUBRO[uno]).join(', ');
    throw new EnlaceInvalido(`El rol ${nombre} solo admite cuentas de estos rubros: ${admitidos}.`);
  }

  /** Lo que admite el enlace y cómo se le nombra al usuario. */
  private static cuentasDe(definicion: DefinicionDeRol, llave: DatosDeEnlace['llave']) {
    const propias = llave ? definicion.cuentasPorLlave?.[llave.id] : undefined;
    const nombre = `«${definicion.nombre}»`;
    const { soloRubros, sinIngresos, soloIngresos } = definicion;
    if (!propias) return { nombre, soloRubros, sinIngresos, soloIngresos };
    return { soloIngresos, ...propias, nombre: `${nombre} para «${llave!.nombre}»` };
  }

  private static esCuentaDeIngresos({ esDeIngreso, rubro }: Cuenta, porRubro: boolean): boolean {
    if (rubro && RUBROS_DE_INGRESOS.includes(rubro)) return true;
    return porRubro && rubro ? false : esDeIngreso;
  }
}
