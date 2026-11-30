import { textoDeEdicion } from '@/modulos/core/utilidades/edicion';
import type { DatosConceptoDeCaja, ConceptoDeCaja } from '../../servicios/conceptos-de-caja.api';

export const OPCIONES_DE_TIPO = { ingreso: 'Ingreso', gasto: 'Gasto' };

/** Lo que muestra cada campo de la ventana mientras se edita un concepto de caja. */
export interface EdicionDeConceptoDeCaja {
  abierta: boolean;
  id: string | null;
  nombre: string;
  tipo: 'ingreso' | 'gasto';
  activo: boolean;
}

const CONCEPTO_DE_CAJA_NUEVO: Omit<EdicionDeConceptoDeCaja, 'abierta' | 'id'> = {
  nombre: '',
  tipo: 'ingreso',
  activo: true,
};

/** La ventana abierta con los datos del concepto de caja, o vacía si es nuevo. */
export function edicionDe(conceptoDeCaja?: ConceptoDeCaja): EdicionDeConceptoDeCaja {
  if (!conceptoDeCaja) return { abierta: true, id: null, ...CONCEPTO_DE_CAJA_NUEVO };
  return {
    abierta: true,
    id: conceptoDeCaja.id,
    nombre: textoDeEdicion(conceptoDeCaja.nombre),
    tipo: conceptoDeCaja.tipo,
    activo: conceptoDeCaja.activo,
  };
}

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeConceptoDeCaja = (edicion: EdicionDeConceptoDeCaja): DatosConceptoDeCaja => ({
  nombre: edicion.nombre,
  tipo: edicion.tipo,
  activo: edicion.activo,
});
