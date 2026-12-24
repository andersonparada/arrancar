import { PUERTO_DE_DEMO, URL_DE_DEMO } from './entorno.js';

/** La orden de cable USB: se corre en Windows, donde está conectado el celular. */
export const ORDEN_DE_CABLE_USB = `adb reverse tcp:${PUERTO_DE_DEMO} tcp:${PUERTO_DE_DEMO}`;

/** Cómo abrir la demo en un celular. Por la dirección de red de la computadora no funciona. */
export const EXPLICACION_DEL_CELULAR = [
  'Celular Android por cable USB (no necesita red ni certificado):',
  '  1. En el celular, active las opciones de desarrollador y la «Depuración por USB».',
  '  2. Conecte el cable a la computadora y acepte el permiso que pide el celular.',
  '  3. En Windows (PowerShell), con las platform-tools de Android (adb):',
  `       ${ORDEN_DE_CABLE_USB}`,
  `  4. En el celular abra ${URL_DE_DEMO}.`,
  '  Al desconectar el cable hay que repetir la orden. Con iPhone, o si falla: https local con Caddy, o la',
  '  ventana de la computadora a 360 px de ancho.',
].join('\n');
