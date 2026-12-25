import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Permisos de la sección «Embarazo y lactancia» de la ficha (PL-EL, `diseno-planilla.md` §34): propios, nunca deducidos de
 * `planilla.trabajadores.*` ni de `planilla.montos.ver`. No hay `.eliminar`, `.importar` ni `.exportar`: un registro hecho por
 * error se anula con motivo. `.editar` exige también `.ver`.
 */
export const permisosDeProteccion: DefinicionPermiso[] = [
  {
    clave: 'planilla.embarazo-y-lactancia.ver',
    reservado: true,
    descripcion: 'Ver los avisos de embarazo y lactancia de las trabajadoras (dato de salud)',
  },
  {
    clave: 'planilla.embarazo-y-lactancia.editar',
    descripcion:
      'Registrar, corregir, cerrar y anular avisos de embarazo y lactancia, y anotar la autorización judicial (también pide ver)',
  },
];
