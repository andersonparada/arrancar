import { Warehouse } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { ENTRADAS_DE_ADMINISTRACION, RUTAS_DE_ADMINISTRACION } from './administracion-del-modulo';
import { ENTRADAS_DE_CATALOGOS, RUTAS_DE_CATALOGOS } from './catalogos-del-modulo';
import { entradasDeCierres, rutasDeCierres } from './cierres-del-modulo';
import { entradasDeMenuDeDeterioros, rutasDeDeterioros } from './deterioros';
import { entradasDeMenuDeMermas, rutasDeMermas } from './mermas';
import { ENTRADAS_DE_OPERACION, RUTAS_DE_OPERACION } from './operacion-del-modulo';
import { ENTRADAS_DE_REPORTES, RUTAS_DE_REPORTES } from './reportes-del-modulo';
import { rutasDeAjustes } from './rutas-de-ajustes';
import { entradaDeMenuDeConteos, rutasDeConteos } from './rutas-de-conteos';
import { ENTRADA_DE_SALDOS_INICIALES, RUTA_DE_SALDOS_INICIALES } from './rutas-de-saldos-iniciales';
import { NOMBRE_INVENTARIOS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Inventarios. Un grupo sin opciones no se muestra. */
export const moduloInventarios: DefinicionModuloCliente = {
  clave: 'inventarios',
  rutas: [
    ...RUTAS_DE_CATALOGOS,
    ...RUTAS_DE_OPERACION,

    RUTA_DE_SALDOS_INICIALES,

    ...rutasDeCierres,
    ...rutasDeAjustes,

    ...rutasDeConteos,

    ...rutasDeDeterioros,
    ...rutasDeMermas,
    ...RUTAS_DE_ADMINISTRACION,
    ...RUTAS_DE_REPORTES,
    // generador: rutas
  ],
  menu: [
    {
      clave: 'inventarios',
      titulo: NOMBRE_INVENTARIOS,
      icono: Warehouse,
      ordenEnInicio: 400,
      entradas: [
        ...ENTRADAS_DE_CATALOGOS,
        ...ENTRADAS_DE_OPERACION,
        ENTRADA_DE_SALDOS_INICIALES,

        ...entradasDeCierres,

        entradaDeMenuDeConteos,

        ...entradasDeMenuDeDeterioros,
        ...entradasDeMenuDeMermas,
        ...ENTRADAS_DE_ADMINISTRACION,
        ...ENTRADAS_DE_REPORTES,
        // generador: menu
      ],
    },
  ],
};
