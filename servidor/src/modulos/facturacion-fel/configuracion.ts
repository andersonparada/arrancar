import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const DE_LA_INSTALACION = { niveles: ['instalacion'], enPreparacion: true } as const;

const entero = (clave: string, predeterminado: number, descripcion: string) =>
  definirConfiguracion({
    clave,
    descripcion,
    esquema: z.number().int().min(1).max(600),
    predeterminado,
    ...DE_LA_INSTALACION,
  });

/** Variables del módulo (diseño §7.7). Se publican con las pantallas y el motor que las usan. */
export const CONFIGURACION_DE_FACTURACION_FEL: readonly DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'facturacion-fel.certificadores.habilitados',
    descripcion: 'Certificadores que se pueden conectar en esta instalación. Sin valor, todos los programados.',
    esquema: z.array(z.string()).nullable(),
    predeterminado: null,
    ...DE_LA_INSTALACION,
  }),
  entero('facturacion-fel.envio.segundos_de_espera', 30, 'Segundos que se espera la respuesta del certificador.'),
  definirConfiguracion({
    clave: 'facturacion-fel.envio.minutos_entre_intentos',
    descripcion: 'Minutos de espera antes de cada nuevo intento; el último se repite.',
    esquema: z.array(z.number().int().min(1).max(1440)).min(1),
    predeterminado: [1, 2, 5, 15, 30, 60],
    ...DE_LA_INSTALACION,
  }),
  entero('facturacion-fel.envio.minutos_antes_de_reenviar', 5, 'Margen antes de reenviar algo que quedó incierto.'),
  entero('facturacion-fel.emision.dias_de_aviso', 3, 'Días sin certificar desde los que se avisa (por confirmar).'),
  entero('facturacion-fel.emision.dias_maximos', 5, 'Días máximos entre emisión y certificación (por confirmar).'),
  entero('facturacion-fel.aceptacion.dias_para_revisar', 6, 'Días para revisar si la SAT aceptó el documento.'),
  definirConfiguracion({
    clave: 'facturacion-fel.avisos.minutos_pendiente',
    descripcion: 'Minutos sin certificar desde los que se avisa que las facturas no están saliendo.',
    esquema: z.number().int().min(1).max(1440),
    predeterminado: 30,
    niveles: ['instalacion', 'empresa'],
    enPreparacion: true,
  }),
];
