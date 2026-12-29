import { despuesDeConfirmar } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DespertadorDelEnvio } from '../aplicacion/puertos/despertador-del-envio.js';

let trabajador: DespertadorDelEnvio | null = null;

/** Lo llama el proceso que corre el trabajador; en las pruebas y las tareas sueltas no hay ninguno. */
export function registrarTrabajador(elQueCorre: DespertadorDelEnvio | null): void {
  trabajador = elQueCorre;
}

/** Despierta al trabajador cuando lo encolado ya está confirmado. */
export const despertadorDelEnvio: DespertadorDelEnvio = {
  despertar: () => {
    const avisar = async () => trabajador?.despertar();
    if (!despuesDeConfirmar(avisar, 'despertar el envío de facturas')) void avisar();
  },
};
