/** Avisa al trabajador que hay algo nuevo por enviar; si no está corriendo, no hace nada. */
export interface DespertadorDelEnvio {
  despertar(): void;
}
