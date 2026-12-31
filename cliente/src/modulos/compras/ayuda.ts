/**
 * Textos de ayuda de las pantallas de Órdenes de compra (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_COMPRAS = {
  ordenes: {
    para: 'Anote lo que pide a un proveedor y mándeselo por WhatsApp, correo o en PDF.',
    pasos: [
      'Toque «Pedir a un proveedor» y elija a quién.',
      'Escriba qué pide y cuánto. Si ya se lo había pedido, tóquelo en la lista.',
      'Toque «Guardar y enviar» y mándele la orden.',
      'Para repetir un pedido, ábralo y toque «Pedir otra vez».',
      'Cuando llegue algo, abra la orden y toque «Anotar lo que llegó».',
    ],
  },
  recibir: {
    para: 'Anote lo que llegó de una orden, aunque sea una parte. No se necesita la factura.',
    pasos: [
      'Escriba cuánto llegó de cada cosa, o toque «Llegó todo».',
      'Elija a qué bodega entra, si se lo pregunta.',
      'Toque «Anotar lo que llegó».',
      'Si se equivocó, anule el recibo desde la orden y vuelva a anotarlo.',
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_COMPRAS = {
  ordenes: {
    titulo: 'Todavía no hay órdenes',
    descripcion: 'Anote aquí lo que pide, para saber qué falta que llegue y a cómo quedó.',
    accion: 'Pedir a un proveedor',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
