/** Pasos de la guía «Primeros pasos» que aporta Libro de compras: los datos fiscales de la empresa. */
import type { PasoDeGuia } from '@/modulos/core/tipos';

export const PRIMEROS_PASOS_LIBRO_DE_COMPRAS: PasoDeGuia[] = [
  {
    clave: 'libro-de-compras.datos-fiscales',
    clavesDelServidor: ['libro-de-compras.datos-fiscales'],
    grupo: 'configurar-empresa',
    orden: 200,
    tipo: 'automatico',
    titulo: 'Datos fiscales: tipo de persona, régimen de IVA e ISR y si retiene impuestos',
    porQue:
      'Con ellos Arrancar calcula sus impuestos según su régimen. Pulse Editar y llene la sección «Datos fiscales del libro de compras». Si no sabe su régimen, pregúntele a su contador.',
    ruta: '/empresas/:empresaActiva',
    destino: 'su empresa',
    permisos: ['empresas.ver', 'empresas.editar'],
  },
];
