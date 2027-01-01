import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { DemasiadasSolicitudes } from '../dominio/errores.js';
import { dependenciasCompartidas } from '../infraestructura/dependencias-compartidas.js';
import { contextoDe } from '../http/contexto-de-la-solicitud.js';
import { operadorDe } from '../http/operador-de-la-solicitud.js';

/**
 * Constante de seguridad (CWE-204): registrar una factura puede responder «hay una venta con ese total» sin guardar
 * nada, así que lo que no se guarda se cuenta para que no se puedan tantear totales. Lo que sí se guarda no cuenta:
 * deja su registro y su auditoría.
 */
export const REGISTROS_SIN_GUARDAR_POR_MINUTO = 30;
const VENTANA_EN_MS = 60_000;
/** Aunque siga, una entrada por usuario y empresa cada cuarto de hora: que no llene la auditoría. */
const ESPERA_ENTRE_ENTRADAS_EN_MS = 15 * 60_000;

/** Demasiados registros de facturas sin guardar en poco tiempo (HTTP 429). */
export class DemasiadosRegistrosDeFacturas extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_registros_de_facturas';

  constructor() {
    super('Hizo muchos intentos seguidos. Espere un minuto; lo escrito no se pierde.');
  }
}

/** Los intentos del último minuto de cada usuario. */
class LimiteDeRegistrosDeFacturas {
  private readonly intentos = new Map<string, { en: number }[]>();
  private readonly deCadaSolicitud = new WeakMap<FastifyRequest, { en: number }>();
  private readonly anotadas = new Map<string, number>();

  /** Guardia: va después de `proteger`. Cuenta la solicitud como un intento hasta que se sepa que guardó. */
  readonly contar = async (solicitud: FastifyRequest): Promise<void> => {
    await this.exigirCupo(solicitud);
    const intento = { en: Date.now() };
    this.recientesDe(solicitud).push(intento);
    this.deCadaSolicitud.set(solicitud, intento);
  };

  /** Guardia de lo que no cuenta por solicitud sino por fila (la bandeja de la SAT): solo exige que queden intentos. */
  readonly exigirCupo = async (solicitud: FastifyRequest): Promise<void> => {
    if (this.recientesDe(solicitud).length < REGISTROS_SIN_GUARDAR_POR_MINUTO) return;
    await this.dejarRastro(solicitud);
    throw new DemasiadosRegistrosDeFacturas();
  };

  /** Suma `cuantos` intentos: las filas de la bandeja que respondieron con la pregunta. */
  sumar(solicitud: FastifyRequest, cuantos: number): void {
    const en = Date.now();
    this.recientesDe(solicitud).push(...Array.from({ length: cuantos }, () => ({ en })));
  }

  /** Gancho `onSend`: lo que se guardó se descuenta. */
  readonly descontar = async (solicitud: FastifyRequest, respuesta: FastifyReply, cuerpo: unknown) => {
    const intento = this.deCadaSolicitud.get(solicitud);
    if (intento && respuesta.statusCode < 300) {
      const recientes = this.recientesDe(solicitud);
      // Si tardó más de un minuto, otra solicitud ya lo depuró: no se borra el intento de nadie más.
      const posicion = recientes.indexOf(intento);
      if (posicion >= 0) recientes.splice(posicion, 1);
    }
    return cuerpo;
  };

  /** Los intentos del usuario en el último minuto; los más viejos se olvidan. */
  private recientesDe(solicitud: FastifyRequest): { en: number }[] {
    const usuarioId = contextoDe(solicitud).usuario.id;
    const ahora = Date.now();
    const recientes = (this.intentos.get(usuarioId) ?? []).filter(({ en }) => ahora - en < VENTANA_EN_MS);
    this.intentos.set(usuarioId, recientes);
    return recientes;
  }

  /** Si no se puede escribir, queda en el registro y responde 429 igual. */
  private async dejarRastro(solicitud: FastifyRequest): Promise<void> {
    const operador = operadorDe(solicitud);
    solicitud.log.warn({ usuarioId: operador.usuarioId }, 'Límite de registros de facturas superado');
    const clave = `${operador.empresaId}:${operador.usuarioId}`;
    if (Date.now() - (this.anotadas.get(clave) ?? 0) < ESPERA_ENTRE_ENTRADAS_EN_MS) return;
    this.anotadas.set(clave, Date.now());
    const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
    const superado = { limite: REGISTROS_SIN_GUARDAR_POR_MINUTO, ventana: '1 minuto' };
    await unidadDeTrabajo
      .ejecutar(operador, () =>
        auditoria.registrar({
          ...{ recurso: 'libro-de-ventas.registros-de-facturas', registroId: operador.usuarioId },
          ...{ accion: 'limite_superado', anterior: superado },
        }),
      )
      .catch((error: unknown) => {
        this.anotadas.delete(clave);
        solicitud.log.error({ err: error }, 'No se pudo auditar el límite de registros de facturas');
      });
  }
}

/** Un solo contador por servidor: lo comparten el Libro de ventas y «Venta con factura». */
const limites = new WeakMap<object, LimiteDeRegistrosDeFacturas>();

export function limiteDeRegistrosDeFacturas(app: FastifyInstance): LimiteDeRegistrosDeFacturas {
  const limite = limites.get(app.server) ?? new LimiteDeRegistrosDeFacturas();
  limites.set(app.server, limite);
  return limite;
}
