import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Las pérdidas del cultivo en pie y su acta. */
export const PERMISOS_DE_PERDIDAS: DefinicionPermiso[] = [
  { clave: 'cultivos.perdidas.ver', descripcion: 'Ver las pérdidas del cultivo en pie' },
  {
    clave: 'cultivos.perdidas.crear',
    descripcion: 'Registrar pérdidas del cultivo en pie (dan de baja costo del ciclo) y adjuntar su primer documento',
  },
  {
    clave: 'cultivos.perdidas.anular',
    descripcion:
      'Anular pérdidas del cultivo en pie, declarar su acta después de registrarlas y reemplazar su documento',
  },
];
