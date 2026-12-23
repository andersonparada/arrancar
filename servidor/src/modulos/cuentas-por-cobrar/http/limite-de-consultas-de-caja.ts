import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { DemasiadosIntentos, respuestaDeLimiteExcedido } from '../../core/compartido/http/limite-de-solicitudes.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  LimiteSuperado,
  RegistrarLimiteDeConsultasSuperado,
} from '../aplicacion/casos-uso/pagos-en-caja/registrar-limite-de-consultas.js';

/** Constante de seguridad: el cajero busca clientes y ve su deuda sin `terceros.ver` ni `cobros.ver` (§24.8-N). */
const CONSULTAS_POR_MINUTO = 60;

type Consulta = LimiteSuperado['consulta'];

/**
 * Limita por usuario de la sesión las consultas de clientes y deudas; al pasarse deja constancia en la auditoría y,
 * si eso falla, en el registro, y responde 429 igual.
 */
export function limitarConsultasDeCaja(app: FastifyInstance, registrar: RegistrarLimiteDeConsultasSuperado) {
  const limitar = app.rateLimit({
    max: CONSULTAS_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `consultas-de-caja:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: respuestaDeLimiteExcedido,
  });
  const dejarRastro = async (solicitud: FastifyRequest, consulta: Consulta): Promise<void> => {
    solicitud.log.warn({ usuarioId: contextoDe(solicitud).usuario.id }, 'Límite de consultas de caja superado');
    const superado = { consulta, limite: CONSULTAS_POR_MINUTO, ventana: '1 minuto' };
    await registrar.ejecutar(operadorDe(solicitud), superado).catch((error: unknown) => {
      solicitud.log.error({ err: error }, 'No se pudo auditar el límite de consultas de caja');
    });
  };
  return (consulta: Consulta) =>
    async function limiteDeConsultas(solicitud: FastifyRequest, respuesta: FastifyReply): Promise<void> {
      try {
        await limitar.call(app, solicitud, respuesta);
      } catch (error) {
        if (error instanceof DemasiadosIntentos) await dejarRastro(solicitud, consulta);
        throw error;
      }
    };
}
