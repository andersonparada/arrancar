import { RegistroDeSecretos } from './aplicacion/almacen-de-secretos.js';
import { cifradorDeSecretos } from './infraestructura/cifrador-del-entorno.js';

export { cifradorDeSecretos };

/** El registro único de la instalación: correo y los módulos con credenciales se anotan al componerse. */
export const registroDeSecretos = new RegistroDeSecretos();
