import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyRequest } from 'fastify';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { RegistrarEnvioDeCondicionADgt } from '../aplicacion/casos-uso/condiciones/registrar-envio-de-condicion-a-dgt.js';
import type { CorregirAntiguedad } from '../aplicacion/casos-uso/trabajadores/corregir-antiguedad.js';
import type { CorregirFechaDeInicio } from '../aplicacion/casos-uso/trabajadores/corregir-fecha-de-inicio.js';
import type { RegistrarPapelesDelContrato } from '../aplicacion/casos-uso/trabajadores/registrar-papeles-del-contrato.js';
import {
  esquemaCorreccionDeAntiguedad,
  esquemaCorreccionDeInicio,
  esquemaEnvioDeCondicionADgt,
  esquemaPapelesDelContrato,
  esquemaParamsDeCondicion,
  esquemaParamsDeRelacion,
  type CorreccionDeAntiguedad,
  type CorreccionDeInicioSolicitada,
  type EnvioDeCondicionADgt,
  type PapelesSolicitados,
  type ParamsDeCondicion,
  type ParamsDeRelacion,
} from './contratos.esquemas-http.js';
import { vistaDelTrabajadorDe } from './trabajadores.controlador.js';

export interface CasosDeContratos {
  corregirAntiguedad: CorregirAntiguedad;
  corregirInicio: CorregirFechaDeInicio;
  registrarPapeles: RegistrarPapelesDelContrato;
  registrarEnvioDeCondicion: RegistrarEnvioDeCondicionADgt;
}

/** Traduce las peticiones de los contratos (antigüedad y papeles de la DGT); no contiene reglas de negocio. */
export class ContratosControlador {
  constructor(private readonly casos: CasosDeContratos) {}

  corregirAntiguedad = (solicitud: FastifyRequest<{ Params: ParamsDeRelacion; Body: CorreccionDeAntiguedad }>) =>
    this.casos.corregirAntiguedad.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      ...solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  corregirInicio = (solicitud: FastifyRequest<{ Params: ParamsDeRelacion; Body: CorreccionDeInicioSolicitada }>) =>
    this.casos.corregirInicio.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      ...solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  registrarPapeles = (solicitud: FastifyRequest<{ Params: ParamsDeRelacion; Body: PapelesSolicitados }>) =>
    this.casos.registrarPapeles.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      papeles: solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  registrarEnvioDeCondicion = (solicitud: FastifyRequest<{ Params: ParamsDeCondicion; Body: EnvioDeCondicionADgt }>) =>
    this.casos.registrarEnvioDeCondicion.ejecutar(operadorDe(solicitud), {
      condicionId: solicitud.params.condicionId,
      fechaDeEnvioADgt: solicitud.body.fechaDeEnvioADgt,
      vista: vistaDelTrabajadorDe(solicitud),
    });
}

const etiquetas = ['Planilla'];

/** Corregir la fecha de ingreso o desde cuándo corre la antigüedad. */
function rutasDeLasFechas(app: Parameters<FastifyPluginAsyncZod>[0], controlador: ContratosControlador) {
  const editar = proteger({ permiso: 'planilla.trabajadores.editar' });
  const conRelacion = { tags: etiquetas, params: esquemaParamsDeRelacion };
  app.put('/planilla/trabajadores/:trabajadorId/relaciones/:relacionId/antiguedad', {
    schema: { ...conRelacion, body: esquemaCorreccionDeAntiguedad },
    preHandler: editar,
    handler: controlador.corregirAntiguedad,
  });
  app.put('/planilla/trabajadores/:trabajadorId/relaciones/:relacionId/fecha-de-inicio', {
    schema: { ...conRelacion, body: esquemaCorreccionDeInicio },
    preHandler: editar,
    handler: controlador.corregirInicio,
  });
}

/** Corregir la antigüedad y anotar los papeles del contrato: cambian la ficha, así que piden `trabajadores.editar`. */
export function rutasDeContratos(controlador: ContratosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const editar = proteger({ permiso: 'planilla.trabajadores.editar' });
    const conRelacion = { tags: etiquetas, params: esquemaParamsDeRelacion };
    rutasDeLasFechas(app, controlador);
    app.put('/planilla/trabajadores/:trabajadorId/relaciones/:relacionId/papeles', {
      schema: { ...conRelacion, body: esquemaPapelesDelContrato },
      preHandler: editar,
      handler: controlador.registrarPapeles,
    });
    app.put('/planilla/condiciones/:condicionId/envio-a-dgt', {
      schema: { tags: etiquetas, params: esquemaParamsDeCondicion, body: esquemaEnvioDeCondicionADgt },
      preHandler: editar,
      handler: controlador.registrarEnvioDeCondicion,
    });
  };
}
