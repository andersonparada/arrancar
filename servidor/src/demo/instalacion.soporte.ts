/** Las cargas completas de las pruebas usan la misma configuración de instalación que la demo; va con la app ya armada. */
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archivoDeInstalacion } from '../modulos/core/configuracion/infraestructura/archivo-de-instalacion.js';
import { obtenerRegistroModulos } from '../modulos/core/modulos-sistema/registro-global.js';
import type { CalendarioDeLaDemo } from './calendario.js';
import { configuracionDeInstalacion } from './carpeta.js';

export function cargarInstalacionDeLaDemo(calendario: CalendarioDeLaDemo): void {
  const ruta = join(tmpdir(), 'instalacion-de-la-demo.json');
  writeFileSync(ruta, JSON.stringify(configuracionDeInstalacion(calendario)));
  archivoDeInstalacion.cargar(ruta, obtenerRegistroModulos());
}
