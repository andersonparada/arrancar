import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ObtenerCatalogosDeGanaderia } from '../aplicacion/casos-uso/catalogos/obtener-catalogos.js';

const PERMISOS_DE_ESTABLECIMIENTOS = ['ganaderia.establecimientos.crear', 'ganaderia.establecimientos.editar'];
const PERMISOS_DE_PRODUCTOS = ['ganaderia.productos-sanitarios.crear', 'ganaderia.productos-sanitarios.editar'];

const PERMISOS_DE_INSTALACIONES = ['ganaderia.lotes.crear', 'ganaderia.lotes.editar'];

const PERMISOS_DE_APLICACIONES = ['ganaderia.sanidad.crear'];

/** Quien registra o corrige ordeños necesita las fincas y los terceros (compradores). */
const PERMISOS_DE_LECHE = ['ganaderia.leche.crear', 'ganaderia.leche.editar', 'ganaderia.reportes.ver'];

/** Quien da de alta o corrige animales, o registra una compra (animales nuevos) o una venta (comprador), necesita terceros, razas y fierros. */
const PERMISOS_DE_ALTA_DE_ANIMALES = [
  'ganaderia.animales.crear',
  'ganaderia.animales.editar',
  'ganaderia.compras.crear',
  'ganaderia.ventas.crear',
];

/** Quien ve animales, maneja lotes, traslada, abre jornadas (la Manga) o edita potreros necesita las fincas y los potreros para elegir. */
const PERMISOS_DE_UBICACIONES = [
  'ganaderia.animales.ver',
  'ganaderia.lotes.crear',
  'ganaderia.lotes.editar',
  'ganaderia.traslados.crear',
  'ganaderia.potreros.ver',
  'ganaderia.jornadas.crear',
  // Las compras, ventas y bajas se filtran y se registran por finca.
  'ganaderia.compras.ver',
  'ganaderia.ventas.ver',
  'ganaderia.bajas.ver',
  'ganaderia.bajas.crear',
  // Los conteos se abren por finca y se cuentan por potrero.
  'ganaderia.conteos.ver',
  'ganaderia.conteos.crear',
  // Las instalaciones son de una finca.
  'ganaderia.instalaciones.crear',
  'ganaderia.instalaciones.editar',
  // Los reportes se filtran por finca.
  'ganaderia.reportes.ver',
];

/** Quien ve compras o ventas, o los reportes, necesita los terceros (proveedor, cliente, comprador) solo para filtrar. */
const PERMISOS_DE_TERCEROS_PARA_FILTRAR = ['ganaderia.reportes.ver', 'ganaderia.compras.ver', 'ganaderia.ventas.ver'];

const tieneAlguno = (solicitud: FastifyRequest, permisos: string[]) =>
  permisos.some((permiso) => solicitud.contexto?.permisos?.has(permiso));

/**
 * `GET /ganaderia/catalogos`: las fincas y los terceros para el establecimiento, los artículos para el producto
 * sanitario y las fincas, potreros, razas y fierros para los animales, sin pedir los permisos de Empresas, Terceros ni Inventarios. Cada lista exige poder crear o editar
 * lo que la usa.
 */
export function rutasDeCatalogos(obtener: ObtenerCatalogosDeGanaderia): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/ganaderia/catalogos', {
      schema: { tags: ['Ganadería'] },
      handler: (solicitud) => {
        const pedidas = {
          establecimientos: tieneAlguno(solicitud, PERMISOS_DE_ESTABLECIMIENTOS),
          productosSanitarios: tieneAlguno(solicitud, PERMISOS_DE_PRODUCTOS),
          animales: tieneAlguno(solicitud, PERMISOS_DE_UBICACIONES),
          altaDeAnimales: tieneAlguno(solicitud, PERMISOS_DE_ALTA_DE_ANIMALES),
          aplicaciones: tieneAlguno(solicitud, PERMISOS_DE_APLICACIONES),
          leche: tieneAlguno(solicitud, PERMISOS_DE_LECHE),
          tercerosParaFiltrar: tieneAlguno(solicitud, PERMISOS_DE_TERCEROS_PARA_FILTRAR),
          instalaciones: tieneAlguno(solicitud, PERMISOS_DE_INSTALACIONES),
        };
        if (!Object.values(pedidas).some(Boolean)) throw new AccesoDenegado();
        return obtener.ejecutar(operadorDe(solicitud), pedidas);
      },
      preHandler: proteger({ modulo: 'ganaderia' }),
    });
  };
}
