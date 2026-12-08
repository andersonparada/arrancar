import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDeSoporteDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ArmarPruebaDeVersion } from '../aplicacion/casos-uso/plantillas-de-cheque/armar-prueba-de-version.js';
import type { CambiarEstadoDePlantilla } from '../aplicacion/casos-uso/plantillas-de-cheque/cambiar-estado-de-plantilla.js';
import type {
  ListarPlantillasDeSoporte,
  ListarVersionesDePlantilla,
  ObtenerVersionDePlantilla,
} from '../aplicacion/casos-uso/plantillas-de-cheque/consultar-plantillas-de-soporte.js';
import type { CrearPlantillaDeCheque } from '../aplicacion/casos-uso/plantillas-de-cheque/crear-plantilla-de-cheque.js';
import type { PublicarVersionDePlantilla } from '../aplicacion/casos-uso/plantillas-de-cheque/publicar-version-de-plantilla.js';
import type { VolverALaDeFabrica } from '../aplicacion/casos-uso/plantillas-de-cheque/volver-a-la-de-fabrica.js';
import type {
  MotivoDePlantilla,
  ParamsDeBase,
  ParamsDeVersion,
  PlantillaNuevaSolicitada,
  VersionNuevaSolicitada,
} from './plantillas-de-cheque.esquemas-http.js';

export interface CasosDeUsoDePlantillasDeCheque {
  listar: ListarPlantillasDeSoporte;
  versiones: ListarVersionesDePlantilla;
  version: ObtenerVersionDePlantilla;
  crear: CrearPlantillaDeCheque;
  publicar: PublicarVersionDePlantilla;
  cambiarEstado: CambiarEstadoDePlantilla;
  deFabrica: VolverALaDeFabrica;
  prueba: ArmarPruebaDeVersion;
}

type DeBase = FastifyRequest<{ Params: ParamsDeBase }>;
type DeVersion = FastifyRequest<{ Params: ParamsDeVersion }>;
type ConMotivo = FastifyRequest<{ Params: ParamsDeBase; Body: MotivoDePlantilla }>;

/** Traduce las peticiones de soporte sobre las bases de cheque de la instalación; sin reglas de negocio. */
export class PlantillasDeChequeControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePlantillasDeCheque) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDeSoporteDe(solicitud));

  versiones = (solicitud: DeBase) =>
    this.casosDeUso.versiones.ejecutar(operadorDeSoporteDe(solicitud), solicitud.params.clave);

  version = (solicitud: DeVersion) =>
    this.casosDeUso.version.ejecutar(operadorDeSoporteDe(solicitud), solicitud.params);

  prueba = (solicitud: DeVersion) => this.casosDeUso.prueba.ejecutar(operadorDeSoporteDe(solicitud), solicitud.params);

  crear = async (solicitud: FastifyRequest<{ Body: PlantillaNuevaSolicitada }>, respuesta: FastifyReply) => {
    const creada = await this.casosDeUso.crear.ejecutar(operadorDeSoporteDe(solicitud), solicitud.body);
    return respuesta.status(201).send(creada);
  };

  publicar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeBase; Body: VersionNuevaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const publicada = await this.casosDeUso.publicar.ejecutar(operadorDeSoporteDe(solicitud), {
      ...solicitud.body,
      clave: solicitud.params.clave,
    });
    return respuesta.status(201).send(publicada);
  };

  inactivar = (solicitud: ConMotivo) => this.cambiarEstado(solicitud, false);

  reactivar = (solicitud: ConMotivo) => this.cambiarEstado(solicitud, true);

  deFabrica = (solicitud: ConMotivo) =>
    this.casosDeUso.deFabrica.ejecutar(operadorDeSoporteDe(solicitud), {
      clave: solicitud.params.clave,
      motivo: solicitud.body.motivo,
    });

  private cambiarEstado(solicitud: ConMotivo, activa: boolean) {
    return this.casosDeUso.cambiarEstado.ejecutar(operadorDeSoporteDe(solicitud), {
      clave: solicitud.params.clave,
      activa,
      motivo: solicitud.body.motivo,
    });
  }
}
