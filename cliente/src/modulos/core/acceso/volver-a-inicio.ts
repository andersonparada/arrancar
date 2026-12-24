import type { Router } from 'vue-router';

/**
 * Lleva a Inicio aunque ya se esté allí: sin `force`, el enrutador no navega y las reglas de acceso no se vuelven a
 * aplicar a la sesión que acaba de cambiar (otra empresa puede pedir cambiar la contraseña).
 */
export const volverAInicio = (router: Pick<Router, 'push'>) => router.push({ name: 'inicio', force: true });
