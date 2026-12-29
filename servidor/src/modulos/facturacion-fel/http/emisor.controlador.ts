import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarDatosDelEmisor } from '../aplicacion/casos-uso/emisor/guardar-datos-del-emisor.js';
import type { MarcarEmpresaDePractica } from '../aplicacion/casos-uso/emisor/marcar-empresa-de-practica.js';
import type { ObtenerDatosDelEmisor } from '../aplicacion/casos-uso/emisor/obtener-datos-del-emisor.js';
import type { CerrarResolucion } from '../aplicacion/casos-uso/resoluciones/cerrar-resolucion.js';
import type { ListarResoluciones } from '../aplicacion/casos-uso/resoluciones/listar-resoluciones.js';
import type { RegistrarResolucion } from '../aplicacion/casos-uso/resoluciones/registrar-resolucion.js';
import type {
  esquemaCierreDeResolucion,
  esquemaDatosDelEmisor,
  esquemaMarcaDePractica,
  esquemaParamsResolucion,
  esquemaResolucion,
} from './emisor.esquemas-http.js';

export interface CasosDeUsoDelEmisor {
  obtener: ObtenerDatosDelEmisor;
  guardar: GuardarDatosDelEmisor;
  marcarPractica: MarcarEmpresaDePractica;
  listar: ListarResoluciones;
  registrar: RegistrarResolucion;
  cerrar: CerrarResolucion;
}

type Con<Cuerpo> = FastifyRequest<{ Body: z.output<Cuerpo & z.ZodType> }>;
type Cierre = FastifyRequest<{
  Params: z.output<typeof esquemaParamsResolucion>;
  Body: z.output<typeof esquemaCierreDeResolucion>;
}>;

export class EmisorControlador {
  constructor(private readonly casos: CasosDeUsoDelEmisor) {}

  obtener = (solicitud: FastifyRequest) => this.casos.obtener.ejecutar(operadorDe(solicitud));

  guardar = (solicitud: Con<typeof esquemaDatosDelEmisor>) =>
    this.casos.guardar.ejecutar(operadorDe(solicitud), solicitud.body);

  marcarPractica = (solicitud: Con<typeof esquemaMarcaDePractica>) =>
    this.casos.marcarPractica.ejecutar(operadorDe(solicitud), solicitud.body);

  listarResoluciones = (solicitud: FastifyRequest) => this.casos.listar.ejecutar(operadorDe(solicitud));

  registrarResolucion = async (solicitud: Con<typeof esquemaResolucion>, respuesta: FastifyReply) => {
    const registrada = await this.casos.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(registrada);
  };

  cerrarResolucion = (solicitud: Cierre) =>
    this.casos.cerrar.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.body });
}
