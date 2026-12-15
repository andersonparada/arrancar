import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CargoVigenteDelMes, ModoAlReabrir } from '../../dominio/reglas-de-reapertura.js';

/**
 * Los cargos vigentes de un mes de toda la empresa, sin la RLS de localidad: quien reabre el mes en Activos fijos puede
 * no ver la localidad ni el ciclo (S-1). Devuelve solo lo que pide el mensaje.
 */
export interface CargosVigentesDelMes {
  /** Candado exclusivo de los cargos del mes: una carga que ya leyó el mes cerrado termina antes de que se lean. */
  bloquearMes(mes: string): Promise<void>;
  delMes(mes: string): Promise<CargoVigenteDelMes[]>;
}

/** Qué hace Cultivos al reabrir Activos fijos un mes con cargos (configuración de la empresa). */
export interface ModoAlReabrirActivosFijos {
  paraEmpresa(operador: Operador): Promise<ModoAlReabrir>;
}

/** Los permisos del operador en su cuenta (consulta fuera de la RLS de la transacción en curso). */
export interface PermisosDelOperador {
  tiene(operador: Operador, permiso: string): Promise<boolean>;
}

/** Anula un cargo dentro de la transacción en curso (la del caso de uso que lo pide). */
export interface AnuladorDeCargos {
  anular(operador: Operador, entrada: { cargoId: string; motivo: string }): Promise<void>;
  /** De esos cargos, los que el operador ve (la localidad del cargo está en su alcance). */
  visibles(cargoIds: string[]): Promise<Set<string>>;
}
