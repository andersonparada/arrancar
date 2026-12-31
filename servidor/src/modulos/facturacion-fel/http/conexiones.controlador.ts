import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActivarConexion } from '../aplicacion/casos-uso/conexiones/activar-conexion.js';
import type {
  ConsultarCambioDeCertificador,
  ReemplazarConexion,
  VolverAlPortal,
} from '../aplicacion/casos-uso/conexiones/cambiar-de-certificador.js';
import type { CerrarConexion } from '../aplicacion/casos-uso/conexiones/cerrar-conexion.js';
import type { CrearConexion } from '../aplicacion/casos-uso/conexiones/crear-conexion.js';
import type { EditarConexion } from '../aplicacion/casos-uso/conexiones/editar-conexion.js';
import type { EnviarFacturaDePrueba } from '../aplicacion/casos-uso/solicitudes/enviar-factura-de-prueba.js';
import type { GuardarCredenciales } from '../aplicacion/casos-uso/conexiones/guardar-credenciales.js';
import type { ListarCertificadores } from '../aplicacion/casos-uso/conexiones/listar-certificadores.js';
import type { ListarConexiones } from '../aplicacion/casos-uso/conexiones/listar-conexiones.js';
import type { ProbarConexion } from '../aplicacion/casos-uso/conexiones/probar-conexion.js';
import type { ReanudarConexion } from '../aplicacion/casos-uso/conexiones/reanudar-conexion.js';
import type { RetirarConexion } from '../aplicacion/casos-uso/conexiones/retirar-conexion.js';
import type {
  esquemaConexion,
  esquemaCredenciales,
  esquemaEdicionDeConexion,
  esquemaFacturaDePrueba,
  esquemaReanudacion,
  esquemaReemplazo,
  esquemaParamsConexion,
} from './conexiones.esquemas-http.js';

export interface CasosDeUsoDeConexiones {
  certificadores: ListarCertificadores;
  listar: ListarConexiones;
  crear: CrearConexion;
  editar: EditarConexion;
  credenciales: GuardarCredenciales;
  probar: ProbarConexion;
  activar: ActivarConexion;
  retirar: RetirarConexion;
  cerrar: CerrarConexion;
  prueba: EnviarFacturaDePrueba;
  reanudar: ReanudarConexion;
  cambio: ConsultarCambioDeCertificador;
  reemplazar: ReemplazarConexion;
  volverAlPortal: VolverAlPortal;
}

type Parametros = z.output<typeof esquemaParamsConexion>;
type DeUna = FastifyRequest<{ Params: Parametros }>;

export class ConexionesControlador {
  constructor(private readonly casos: CasosDeUsoDeConexiones) {}

  certificadores = (solicitud: FastifyRequest) => this.casos.certificadores.ejecutar(operadorDe(solicitud));

  listar = (solicitud: FastifyRequest) => this.casos.listar.ejecutar(operadorDe(solicitud));

  crear = async (solicitud: FastifyRequest<{ Body: z.output<typeof esquemaConexion> }>, respuesta: FastifyReply) => {
    const creada = await this.casos.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(creada);
  };

  editar = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaEdicionDeConexion> }>,
    respuesta: FastifyReply,
  ) => {
    await this.casos.editar.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
    return respuesta.status(204).send();
  };

  credenciales = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaCredenciales> }>,
    respuesta: FastifyReply,
  ) => {
    await this.casos.credenciales.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
    return respuesta.status(204).send();
  };

  probar = (solicitud: DeUna) => this.casos.probar.ejecutar(operadorDe(solicitud), solicitud.params);

  facturaDePrueba = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaFacturaDePrueba> }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { ...solicitud.params, ...solicitud.body };
    return respuesta.status(201).send(await this.casos.prueba.ejecutar(operadorDe(solicitud), pedido));
  };

  activar = async (solicitud: DeUna, respuesta: FastifyReply) => {
    await this.casos.activar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };

  retirar = async (solicitud: DeUna, respuesta: FastifyReply) => {
    await this.casos.retirar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };

  reanudar = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaReanudacion> }>,
    respuesta: FastifyReply,
  ) => {
    await this.casos.reanudar.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
    return respuesta.status(204).send();
  };

  cambio = (solicitud: DeUna) => this.casos.cambio.ejecutar(operadorDe(solicitud), solicitud.params);

  reemplazar = async (
    solicitud: FastifyRequest<{ Params: Parametros; Body: z.output<typeof esquemaReemplazo> }>,
    respuesta: FastifyReply,
  ) => {
    await this.casos.reemplazar.ejecutar(operadorDe(solicitud), { ...solicitud.body, ...solicitud.params });
    return respuesta.status(204).send();
  };

  volverAlPortal = async (solicitud: DeUna, respuesta: FastifyReply) => {
    await this.casos.volverAlPortal.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };

  cerrar = async (solicitud: DeUna, respuesta: FastifyReply) => {
    await this.casos.cerrar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };
}
