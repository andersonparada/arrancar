import { z } from 'zod';
import { definirConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

/** Las variables de los intereses con ISR retenido (H8 y U-8). */
export const configuracionDeIntereses = [
  definirConfiguracion({
    clave: 'bancos.intereses.tasa_isr',
    descripcion: 'Tasa de ISR que se propone al registrar una nota de intereses (el usuario puede cambiar el monto).',
    esquema: z.number().min(0).max(1),
    predeterminado: 0.1,
    niveles: ['instalacion', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'bancos.intereses.pedir_isr_de_la_constancia',
    descripcion:
      'En una nota de intereses de una cuenta en moneda extranjera, ofrece escribir el ISR en quetzales de la constancia del banco (el bruto en quetzales es el neto convertido más ese ISR).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion', 'empresa'],
    publica: true,
  }),
];
