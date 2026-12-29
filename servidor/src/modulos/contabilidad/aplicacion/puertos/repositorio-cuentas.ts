import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { Cuenta, CuentaId } from '../../dominio/cuenta.js';

/** Un rol enlazado a la cuenta, con su llave. */
export interface RolEnlazado {
  rol: RolDeCuenta;
  llave: string | null;
}

/** Guarda y recupera las cuentas para modificarlas. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioCuentas {
  buscar(id: CuentaId): Promise<Cuenta | null>;
  buscarPorCodigo(codigo: string): Promise<Cuenta | null>;
  /**
   * La busca y la bloquea contra cambios (`for no key update`) hasta el fin de la transacción: quien le inserta una hija
   * (el disparador toma `for share`) espera, y las reglas que dependen de sus hijas se revisan con lo ya confirmado.
   */
  buscarParaCambiar(id: CuentaId): Promise<Cuenta | null>;
  /** Como `buscarPorCodigo`, pero la bloquea (`for share`): nadie le cambia el tipo ni el detalle mientras se le crea una hija. */
  buscarPorCodigoParaCompartir(codigo: string): Promise<Cuenta | null>;
  /** Si la cuenta tiene cuentas inferiores. */
  tieneHijas(id: CuentaId): Promise<boolean>;
  /** Si algún rol de sistema está enlazado a la cuenta. */
  tieneEnlaces(id: CuentaId): Promise<boolean>;
  /** Los roles enlazados a la cuenta. */
  rolesEnlazados(id: CuentaId): Promise<RolEnlazado[]>;
  /** Si tiene líneas contabilizadas en un período que no está abierto. */
  tieneLineasEnPeriodoNoAbierto(id: CuentaId): Promise<boolean>;
  /** Si alguna línea de partida (no anulada) usa la cuenta. */
  tieneLineas(id: CuentaId): Promise<boolean>;
  /** Si el saldo de la cuenta en partidas contabilizadas es distinto de cero. */
  tieneSaldo(id: CuentaId): Promise<boolean>;
  /** ¿Hay alguna cuenta en la empresa? La máscara de códigos no cambia desde la primera. */
  hayCuentas(): Promise<boolean>;
  agregar(cuenta: Cuenta): Promise<void>;
  guardar(cuenta: Cuenta): Promise<void>;
  eliminar(cuenta: Cuenta): Promise<void>;
}
