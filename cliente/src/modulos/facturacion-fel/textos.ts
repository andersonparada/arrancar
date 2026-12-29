/** Nombres de las ventanas y del menú del módulo Facturación electrónica. */

export const NOMBRE_FACTURACION_FEL = 'Facturación electrónica';

export const VENTANAS_FACTURACION_FEL = {
  porCertificar: {
    titulo: 'Facturas por certificar',
    descripcion: 'Lo que está saliendo hacia su certificador y lo que necesita su revisión.',
  },
  conexiones: {
    titulo: 'Mi certificador',
    descripcion: 'Conecte y pruebe su certificador. Todavía no se emiten facturas desde la aplicación.',
    nuevo: 'Conectar mi certificador',
  },
  emisor: {
    titulo: 'Datos del emisor',
    descripcion: 'El correo de copia y las resoluciones de la SAT que van en sus facturas.',
  },
  // generador: ventanas
} as const;
