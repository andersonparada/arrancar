/**
 * Textos de ayuda de las pantallas de Facturación electrónica (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_FACTURACION_FEL = {
  conexiones: {
    para: 'Sirve para conectar su empresa con el certificador de facturas que usted contrató y comprobar que responde.',
    pasos: [
      'Toque «Conectar mi certificador» y elija cuál es.',
      'Escriba los datos que le dio el certificador y su contraseña de esta aplicación.',
      'Toque «Probar».',
      'Si responde, toque «Activar» en la tarjeta de la conexión.',
    ],
    preguntas: [
      {
        pregunta: '¿Puedo ver la clave que guardé?',
        respuesta: 'No. Se guarda cifrada y nunca se muestra; si cambió, escríbala de nuevo.',
      },
      {
        pregunta: '¿Por qué no me deja cambiar el NIT de la empresa?',
        respuesta: 'Porque una conexión activa factura con ese NIT. Ciérrela primero.',
      },
    ],
  },
  emisor: {
    para: 'Sirve para guardar lo que su factura necesita y no está en la ficha de la empresa.',
    preguntas: [
      {
        pregunta: '¿Cómo corrijo una resolución?',
        respuesta: 'No se borra ni se cambia: ciérrela con su último día y registre la correcta.',
      },
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_FACTURACION_FEL = {
  conexiones: {
    titulo: 'Todavía no hay ninguna conexión',
    descripcion: 'Tenga a la mano los datos que le dio su certificador.',
    accion: 'Conectar mi certificador',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
