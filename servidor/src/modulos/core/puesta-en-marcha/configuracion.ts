import { z } from 'zod';
import { definirConfiguracion } from '../modulos-sistema/definicion-modulo.js';

/** Sin saltos de línea ni caracteres de control (se muestra siempre como texto, nunca como HTML). */
const textoDeUnaLinea = /^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]*$/u;

/** Variables de la ayuda dentro de la app (`docs/modulos/diseno-ayuda.md` §3.2). */
export const variablesDeAyuda = [
  definirConfiguracion({
    clave: 'core.ayuda.mostrar_primeros_pasos',
    descripcion:
      'Muestra en Inicio la guía «Primeros pasos». Soporte la apaga, por ejemplo, para un cliente que migra acompañado.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion', 'cuenta', 'empresa'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'core.ayuda.contacto_de_soporte',
    descripcion:
      'Contacto de soporte que se muestra en la guía y en las ayudas (texto de una línea). Vacío: «Comuníquese con quien le vendió el servicio».',
    esquema: z
      .string()
      .trim()
      .max(200)
      .regex(textoDeUnaLinea, 'Escriba el contacto en una sola línea, sin caracteres de control.'),
    predeterminado: '',
    niveles: ['instalacion', 'cuenta'],
    publica: true,
  }),
  definirConfiguracion({
    clave: 'core.ayuda.guia_de_alta',
    descripcion:
      'Enciende la guía de soporte «Alta de un cliente» en Plataforma → Cuentas. La usa soporte, no el cliente; por eso solo se fija en la instalación.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: ['instalacion'],
  }),
];
