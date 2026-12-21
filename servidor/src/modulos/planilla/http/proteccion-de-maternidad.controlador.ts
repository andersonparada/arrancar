import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/anular-proteccion.js';
import type { AutorizarProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/autorizar-proteccion.js';
import type { CerrarProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/cerrar-proteccion.js';
import type { CorregirProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/corregir-proteccion.js';
import type { ObtenerSeccionDeProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/obtener-seccion-de-proteccion.js';
import type { RegistrarProteccion } from '../aplicacion/casos-uso/proteccion-de-maternidad/registrar-proteccion.js';
import type {
  AnulacionDeProteccion,
  AutorizacionSolicitada,
  CierreDeProteccion,
  CorreccionDeProteccion,
  ParamsDeLaSeccion,
  ParamsDeProteccion,
  ProteccionNueva,
} from './proteccion-de-maternidad.esquemas-http.js';

export interface CasosDeUsoDeProteccion {
  obtener: ObtenerSeccionDeProteccion;
  registrar: RegistrarProteccion;
  corregir: CorregirProteccion;
  cerrar: CerrarProteccion;
  autorizar: AutorizarProteccion;
  anular: AnularProteccion;
}

type Con<Params, Body = unknown> = FastifyRequest<{ Params: Params; Body: Body }>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ProteccionDeMaternidadControlador {
  constructor(private readonly casos: CasosDeUsoDeProteccion) {}

  obtener = (solicitud: Con<ParamsDeLaSeccion>) =>
    this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params.trabajadorId);

  registrar = async (solicitud: Con<ParamsDeLaSeccion, ProteccionNueva>, respuesta: FastifyReply) => {
    const registro = await this.casos.registrar.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      datos: solicitud.body,
    });
    return respuesta.status(201).send(registro);
  };

  corregir = (solicitud: Con<ParamsDeProteccion, CorreccionDeProteccion>) => {
    const { motivo, ...datos } = solicitud.body;
    return this.casos.corregir.ejecutar(operadorDe(solicitud), { ...solicitud.params, datos, motivo });
  };

  cerrar = (solicitud: Con<ParamsDeProteccion, CierreDeProteccion>) =>
    this.casos.cerrar.ejecutar(operadorDe(solicitud), { ...solicitud.params, fecha: solicitud.body.fecha });

  autorizar = (solicitud: Con<ParamsDeProteccion, AutorizacionSolicitada>) =>
    this.casos.autorizar.ejecutar(operadorDe(solicitud), { ...solicitud.params, autorizacion: solicitud.body });

  anular = async (solicitud: Con<ParamsDeProteccion, AnulacionDeProteccion>, respuesta: FastifyReply) => {
    await this.casos.anular.ejecutar(operadorDe(solicitud), { ...solicitud.params, motivo: solicitud.body.motivo });
    return respuesta.status(204).send();
  };
}
