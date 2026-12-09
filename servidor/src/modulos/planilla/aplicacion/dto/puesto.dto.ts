import type { AvisoDePuesto } from '../../dominio/avisos-de-puesto.js';
import type { ConceptoDeSistemaDelPuesto } from '../../dominio/conceptos-de-sistema-del-puesto.js';
import type { FormaDeCalculo } from '../../dominio/datos-de-concepto.js';
import type { ConceptoDePuesto, DatosDePuesto } from '../../dominio/datos-de-puesto.js';

/** Un concepto por omisión del puesto, con su nombre. Sin `montos.ver`, `valor` y `cantidad` van en `null`. */
export interface ConceptoDePuestoDto extends ConceptoDePuesto {
  codigo: string;
  nombre: string;
  formaDeCalculo: FormaDeCalculo;
}

/**
 * Un puesto tal como lo ve el usuario. Sin `planilla.montos.ver`, el salario, su unidad y los valores y cantidades de
 * sus conceptos van en `null` (los proyecta `proyectarMontosDelPuesto`). Los conceptos de sistema son de solo lectura.
 */
export interface PuestoDto extends Omit<DatosDePuesto, 'conceptos'> {
  id: string;
  departamentoNombre: string | null;
  conceptos: ConceptoDePuestoDto[];
  conceptosDeSistema: ConceptoDeSistemaDelPuesto[];
}

/** El puesto con lo que conviene avisar de él; los avisos no llevan cifras. */
export interface PuestoConAvisos extends PuestoDto {
  avisos: AvisoDePuesto[];
}

/**
 * Lo que se recibe para crear o cambiar un puesto, ya validado en su forma. Sin `conceptos`, al crear se proponen los
 * de oficio del tipo de pago y al editar se dejan los que tiene.
 */
export interface SolicitudDePuesto extends Omit<DatosDePuesto, 'conceptos' | 'activo'> {
  conceptos?: ConceptoDePuesto[];
}

/** Quién mira: si puede ver y escribir los montos (`planilla.montos.ver`). */
export interface VistaDelPuesto {
  verMontos: boolean;
}

/** Lo que propone el sistema al elegir el tipo de pago de un puesto nuevo. */
export interface PropuestaDePuesto {
  /** Nula con sueldo: depende del puesto (manual, intelectual o doméstico) y el usuario la elige. */
  claseDeTrabajo: DatosDePuesto['claseDeTrabajo'] | null;
  tipoDeContrato: DatosDePuesto['tipoDeContrato'];
  conceptos: ConceptoDePuestoDto[];
  conceptosDeSistema: ConceptoDeSistemaDelPuesto[];
}
