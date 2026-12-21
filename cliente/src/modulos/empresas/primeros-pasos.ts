/** Pasos de la guía «Primeros pasos» que aporta Empresas: sus datos, la fecha de inicio y las localidades. */
import type { PasoDeGuia } from '@/modulos/core/tipos';

const PERMISOS_DE_LA_EMPRESA = ['empresas.ver', 'empresas.editar'];

export const PRIMEROS_PASOS_EMPRESAS: PasoDeGuia[] = [
  {
    clave: 'empresas.datos',
    clavesDelServidor: ['empresas.nit', 'empresas.razon-social'],
    grupo: 'configurar-empresa',
    orden: 100,
    tipo: 'automatico',
    titulo: 'Datos de la empresa: NIT y nombre o razón social',
    porQue:
      'Aparecen en sus documentos y reportes. Pulse Editar y escriba el NIT y, en «Datos fiscales», el nombre o razón social, tal como están en su constancia del RTU.',
    ruta: '/empresas/:empresaActiva',
    destino: 'su empresa',
    permisos: PERMISOS_DE_LA_EMPRESA,
  },
  {
    clave: 'empresas.fecha-de-inicio',
    clavesDelServidor: ['empresas.fecha-de-inicio'],
    grupo: 'configurar-empresa',
    orden: 300,
    tipo: 'automatico',
    titulo: 'Fecha de inicio',
    porQue:
      'Es el día desde el que va a registrar todo en Arrancar; lo anterior entra como saldos iniciales. Lo mejor es el 1 de enero o, como mínimo, el primer día de un mes. Mientras la carga inicial está abierta puede corregirla; al cerrarla queda fija.',
    ruta: '/empresas/:empresaActiva',
    destino: 'su empresa',
    permisos: PERMISOS_DE_LA_EMPRESA,
  },
  {
    clave: 'empresas.localidades',
    clavesDelServidor: ['empresas.localidades'],
    grupo: 'configurar-empresa',
    orden: 600,
    tipo: 'automatico',
    opcional: true,
    titulo: 'Localidades: sucursales, fincas, bodegas…',
    porQue:
      'Si su empresa opera en varios lugares, regístrelos aquí. Si opera en uno solo, cree una con ese nombre o déjelo para después.',
    ruta: '/empresas/localidades',
    destino: 'Localidades',
    // Solo el permiso de abrir la lista: el servidor calcula el paso con otros dos más; sin ellos queda informativo.
    permisos: ['empresas.localidades.ver'],
  },
];
