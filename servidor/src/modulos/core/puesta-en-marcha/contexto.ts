import type { FastifyPluginAsync } from 'fastify';
import type { DependenciasCompartidas } from '../compartido/aplicacion/dependencias-compartidas.js';
import { obtenerRegistroModulos } from '../modulos-sistema/registro-global.js';
import { ConsultarAvanceDePuestaEnMarcha } from './aplicacion/casos-uso/consultar-avance-de-puesta-en-marcha.js';
import { PuestaEnMarchaControlador } from './http/puesta-en-marcha.controlador.js';
import { rutasDePuestaEnMarcha } from './http/puesta-en-marcha.rutas.js';
import { CatalogoDePasosDelRegistro } from './infraestructura/catalogo-de-pasos-del-registro.js';
import { RegistroDeFallosEnPino } from './infraestructura/registro-de-fallos-en-pino.js';

/** Raíz de composición de la puesta en marcha: el avance de la guía «Primeros pasos» de Inicio. */
export function componerPuestaEnMarcha({ unidadDeTrabajo }: DependenciasCompartidas): FastifyPluginAsync {
  return async (app) => {
    const consultarAvance = new ConsultarAvanceDePuestaEnMarcha({
      catalogo: new CatalogoDePasosDelRegistro(obtenerRegistroModulos),
      unidadDeTrabajo,
      registro: new RegistroDeFallosEnPino(app.log),
    });
    await app.register(rutasDePuestaEnMarcha(new PuestaEnMarchaControlador(consultarAvance)));
  };
}
