/** Pasos de la guía «Primeros pasos» que aporta Libro de compras: los datos fiscales de la empresa. */
import type { PasoDeGuia } from '@/modulos/core/tipos';
import { TEXTOS_DE_REGIMEN_DEROGADO } from './textos';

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
  {
    // Aviso (P6): solo sale si el servidor dice «hecho: false»; nunca tiene casilla ni cuenta como pendiente.
    clave: 'libro-de-compras.regimen-vigente',
    clavesDelServidor: ['libro-de-compras.regimen-vigente'],
    grupo: 'configurar-empresa',
    orden: 250,
    tipo: 'aviso',
    titulo: 'Su régimen de IVA ya no existe',
    porQue: TEXTOS_DE_REGIMEN_DEROGADO.ficha,
    ruta: '/empresas/:empresaActiva',
    destino: 'su empresa',
    permisos: ['empresas.ver', 'empresas.editar'],
  },
];
