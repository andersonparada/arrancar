import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';
import { alCambiarLasComprasPagadas } from './infraestructura/cambio-de-compras-pagadas.js';
import { CLAVE_DE_AL_CERRAR_EL_ANIO } from './infraestructura/cierre-de-compras-pagadas.js';
import { CLAVE_DE_COMPRAS_PAGADAS } from './infraestructura/compras-pagadas-en-configuracion.js';

/** «Compras ya pagadas» (LC-DP): encenderla en la empresa y qué pasa al cerrar el año con lo que falta aclarar. */
export const configuracionDeComprasPagadas: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: CLAVE_DE_AL_CERRAR_EL_ANIO,
    descripcion: 'Qué pasa al cerrar el año si hay compras pagadas sin decir con qué.',
    requiereModulo: 'contabilidad',
    esquema: z.enum(['impide', 'pide_motivo']),
    etiquetas: { impide: 'No deja cerrar el año', pide_motivo: 'Deja cerrar si se escribe el motivo' },
    predeterminado: 'impide',
    niveles: ['empresa'],
    publica: true,
    auditada: true,
  }),
  definirConfiguracion({
    clave: CLAVE_DE_COMPRAS_PAGADAS,
    descripcion:
      'Anotar aquí cómo se pagó cada compra. Para empresas que no llevan aparte lo que deben: cada factura dice si ya se pagó y con qué.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    publica: true,
    auditada: true,
    alCambiar: alCambiarLasComprasPagadas,
  }),
];
