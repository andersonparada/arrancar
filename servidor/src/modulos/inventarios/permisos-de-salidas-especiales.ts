import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los permisos de las salidas especiales de mercadería (retiro del dueño, donación y muestra). */
export const permisosDeSalidasEspeciales: DefinicionPermiso[] = [
  {
    clave: 'inventarios.salidas-especiales.crear',
    descripcion: 'Registrar salidas especiales de mercadería: retiro del dueño, donación o muestra',
  },
  {
    clave: 'inventarios.salidas-especiales.editar',
    descripcion: 'Anotar o corregir la factura (FEL) emitida por una salida especial',
  },
  { clave: 'inventarios.salidas-especiales.anular', descripcion: 'Anular salidas especiales de mercadería' },
];
