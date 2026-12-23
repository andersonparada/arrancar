import type { Identificador } from '../../../core/compartido/dominio/identificador.js';

export const CLASES_DE_CUADRILLA = ['propia', 'contratista'] as const;
export const ESTADOS_DE_CUADRILLA = ['abierta', 'cerrada'] as const;
export const DOCUMENTOS_DE_COBRO = ['factura', 'factura_especial'] as const;

export type ClaseDeCuadrilla = (typeof CLASES_DE_CUADRILLA)[number];
export type EstadoDeCuadrilla = (typeof ESTADOS_DE_CUADRILLA)[number];
export type DocumentoDeCobro = (typeof DOCUMENTOS_DE_COBRO)[number];

/**
 * Lo que se escribe de una cuadrilla (`docs/modulos/diseno-planilla.md` §39.3). Las propias llevan grupo y puesto; las
 * de contratista, el tercero, lo pactado y las tres preguntas sobre quién responde como patrono.
 */
export interface DatosDeCuadrilla {
  nombre: string;
  clase: ClaseDeCuadrilla;
  localidadId: string;
  grupoDePagoId: string | null;
  puestoId: string | null;
  encargadoTrabajadorId: string | null;
  conceptoDeUnidadesId: string | null;
  unidad: string | null;
  descripcionDelHecho: string | null;
  contratistaTerceroId: string | null;
  numeroPatronalDelContratista: string | null;
  contratoEscrito: boolean | null;
  mediosPropios: boolean | null;
  empresaDirigeElTrabajo: boolean | null;
  documentoDeCobro: DocumentoDeCobro | null;
  tarifaDiaria: string | null;
  tarifaPorUnidad: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeCuadrilla extends DatosDeCuadrilla {
  id: Identificador<'Cuadrilla'>;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeCuadrilla;
}
