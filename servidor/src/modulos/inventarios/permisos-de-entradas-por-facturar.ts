import type { DefinicionPermiso, DefinicionRecursoSensible } from '../core/modulos-sistema/definicion-modulo.js';

/** «Me llegó»: mercadería de un proveedor antes de su factura. Anotarla y devolverla pide el Libro de compras. */
export const permisosDeEntradasPorFacturar: DefinicionPermiso[] = [
  { clave: 'inventarios.entradas-por-facturar.ver', descripcion: 'Ver la mercadería recibida antes de la factura' },
  {
    clave: 'inventarios.entradas-por-facturar.crear',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Anotar mercadería que llegó sin factura, con la foto de su vale',
  },
  {
    clave: 'inventarios.entradas-por-facturar.devolver',
    requiereModulo: 'libro-de-compras',
    descripcion: 'Devolver al proveedor mercadería que todavía no facturó',
  },
];

/** La auditoría de estos documentos lleva costos: sin verlos, el registro anterior no se muestra. */
export const recursosSensiblesPorFacturar: DefinicionRecursoSensible[] = [
  { recurso: 'inventarios.entradas-por-facturar', permisoParaVer: 'inventarios.costos.ver' },
  { recurso: 'inventarios.devoluciones-por-facturar', permisoParaVer: 'inventarios.costos.ver' },
];
