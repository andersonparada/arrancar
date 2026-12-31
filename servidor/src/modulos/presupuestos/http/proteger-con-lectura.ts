import { proteger } from '../../core/compartido/http/guardias.js';

const VER = 'presupuestos.presupuestos.ver';

/**
 * La ruta de una acción cuya respuesta trae el presupuesto o sus renglones: además del permiso de la acción exige
 * «ver», que es reservado. Sin él, copiar o editar serían un atajo para leer los montos.
 */
export const protegerConLectura = (permiso: string, para = 'esto') =>
  proteger({
    permiso,
    ademas: { permiso: VER, mensaje: `Para ${para} también necesita «Ver presupuestos».` },
  });
