import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { SaldosInicialesControlador } from './saldos-iniciales.controlador.js';
import {
  esquemaAplicarAApertura,
  esquemaEliminarSaldoInicial,
  esquemaFiltroDeSaldosIniciales,
  esquemaParamsDeClienteDeApertura,
  esquemaParamsDeSaldoInicial,
  esquemaSaldoInicial,
} from './saldos-iniciales.esquemas-http.js';

const tags = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/saldos-iniciales';
const RUTA_DE_UNO = `${RUTA}/:id`;
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.saldos-iniciales.${accion}` });

const rutasDeConsulta =
  (controlador: SaldosInicialesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(RUTA, {
      schema: { tags, querystring: esquemaFiltroDeSaldosIniciales },
      preHandler: permiso('ver'),
      handler: controlador.listar,
    });
    app.get(`${RUTA}/cuadre`, { schema: { tags }, preHandler: permiso('ver'), handler: controlador.cuadre });
    app.get(RUTA_DE_UNO, {
      schema: { tags, params: esquemaParamsDeSaldoInicial },
      preHandler: permiso('ver'),
      handler: controlador.obtener,
    });
  };

const rutasDeCambio =
  (controlador: SaldosInicialesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    app.post(RUTA, {
      schema: { tags, body: esquemaSaldoInicial },
      preHandler: permiso('crear'),
      handler: controlador.crear,
    });
    app.put(RUTA_DE_UNO, {
      schema: { tags, params: esquemaParamsDeSaldoInicial, body: esquemaSaldoInicial },
      preHandler: permiso('editar'),
      handler: controlador.corregir,
    });
    app.delete(RUTA_DE_UNO, {
      schema: { tags, params: esquemaParamsDeSaldoInicial, body: esquemaEliminarSaldoInicial },
      preHandler: permiso('eliminar'),
      handler: controlador.eliminar,
    });
  };

const rutasDeApertura =
  (controlador: SaldosInicialesControlador): FastifyPluginAsyncZod =>
  async (app) => {
    const preHandler = proteger({ permiso: 'cuentas-por-cobrar.cobros.aplicar-a-apertura' });
    app.get('/cuentas-por-cobrar/clientes/:clienteId/cargos-para-apertura', {
      schema: { tags, params: esquemaParamsDeClienteDeApertura },
      preHandler,
      handler: controlador.cargosParaApertura,
    });
    app.post('/cuentas-por-cobrar/cobros/apertura', {
      schema: { tags, body: esquemaAplicarAApertura },
      preHandler,
      handler: controlador.aplicarAApertura,
    });
  };

/** Cargar, corregir, eliminar y consultar los saldos iniciales, y cobrar con la cuenta de apertura. */
export function rutasDeSaldosIniciales(controlador: SaldosInicialesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    await app.register(rutasDeConsulta(controlador));
    await app.register(rutasDeCambio(controlador));
    await app.register(rutasDeApertura(controlador));
  };
}
