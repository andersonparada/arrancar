import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularMargenDeMerma } from '../aplicacion/casos-uso/mermas/anular-margen.js';
import type { AbrirDictamen, SubirDictamen } from '../aplicacion/casos-uso/mermas/archivo-de-dictamen.js';
import type { ListarMargenesDeMerma } from '../aplicacion/casos-uso/mermas/consultar-margenes.js';
import type { RegistrarMargenDeMerma } from '../aplicacion/casos-uso/mermas/registrar-margen.js';
import type { MargenSolicitado, MotivoDeMargenSolicitado, ParamsMargen } from './mermas.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeMermas {
  registrar: RegistrarMargenDeMerma;
  anular: AnularMargenDeMerma;
  listar: ListarMargenesDeMerma;
  subirDictamen: SubirDictamen;
  abrirDictamen: AbrirDictamen;
}

/** Traduce las peticiones HTTP de los porcentajes de merma a casos de uso. */
export class MermasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeMermas) {}

  registrar = async (solicitud: FastifyRequest<{ Body: MargenSolicitado }>, respuesta: FastifyReply) => {
    const margen = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body, vistaDe(solicitud));
    return respuesta.status(201).send(margen);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsMargen; Body: MotivoDeMargenSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(
      operadorDe(solicitud),
      { margenId: solicitud.params.margenId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  subirDictamen = async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const subido = await this.casosDeUso.subirDictamen.ejecutar(operadorDe(solicitud), archivo);
    return respuesta.status(201).send(subido);
  };

  abrirDictamen = async (solicitud: FastifyRequest<{ Params: ParamsMargen }>, respuesta: FastifyReply) => {
    const { tipoMime, contenido } = await this.casosDeUso.abrirDictamen.ejecutar(
      operadorDe(solicitud),
      solicitud.params.margenId,
    );
    return respuesta
      .header('Content-Type', tipoMime)
      .header('Content-Disposition', 'inline; filename="dictamen-de-merma.pdf"')
      .header('Cache-Control', 'private, no-store')
      .send(contenido);
  };
}
