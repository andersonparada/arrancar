import { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import {
  RegistrarDevolucionDeObra,
  type DependenciasDeObra,
} from '../aplicacion/casos-uso/movimientos/registrar-devolucion-de-obra.js';
import { DevolucionesDeObraControlador } from '../http/devoluciones-de-obra.controlador.js';
import { rutasDevolucionesDeObra } from '../http/devoluciones-de-obra.rutas.js';
import { ConsultasDeObraDrizzle } from '../infraestructura/persistencia/consultas-de-obra.drizzle.js';
import { dependenciasDelKardex } from './movimientos.js';

/** Raíz de composición de la devolución de una salida a obra (U-7). */
export function rutasDeDevolucionesDeObra() {
  const dependencias: DependenciasDeObra = { ...dependenciasDelKardex(), obra: new ConsultasDeObraDrizzle() };
  return rutasDevolucionesDeObra(
    new DevolucionesDeObraControlador({
      registrar: new RegistrarDevolucionDeObra(dependencias),
      anular: new AnularDocumento(dependencias, 'devolucion_de_obra'),
    }),
  );
}
