import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CerrarCiclo } from '../aplicacion/casos-uso/cierres/cerrar-ciclo.js';
import type { ProponerCierre } from '../aplicacion/casos-uso/cierres/proponer-cierre.js';
import type { ObtenerCierre } from '../aplicacion/casos-uso/cierres/obtener-cierre.js';
import type { ReabrirCiclo } from '../aplicacion/casos-uso/cierres/reabrir-ciclo.js';
import type { SolicitudDeCierre, VistaDeCierres } from '../aplicacion/dto/cierre.dto.js';
import type { CierreSolicitado, ReaperturaSolicitada } from './cierres.esquemas-http.js';
import type { ParamsCiclo } from './ciclos.esquemas-http.js';
import { registrandoCierreSinCuadrar } from './registro-de-cierre-sin-cuadrar.js';
import { PERMISO_VER_COSTOS, puedeVerContratosDe } from './vista-de-costos.js';

export interface CasosDeUsoDeCierres {
  cerrar: CerrarCiclo;
  reabrir: ReabrirCiclo;
  obtener: ObtenerCierre;
  proponer: ProponerCierre;
}

/** Sin `cultivos.costos.ver` el cierre sale sin dinero. */
const vistaDe = (solicitud: FastifyRequest): VistaDeCierres => ({
  verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS),
  verContratos: puedeVerContratosDe(solicitud),
});

/** Lo que se pide para cerrar, sin los nulos del esquema. */
const solicitudDeCierre = (cuerpo: CierreSolicitado): SolicitudDeCierre => ({
  fecha: cuerpo.fecha ?? undefined,
  enLaFechaDeLaUltimaCosecha: cuerpo.enLaFechaDeLaUltimaCosecha,
  enLaFechaDelUltimoMovimiento: cuerpo.enLaFechaDelUltimoMovimiento,
  preciosEnFinca: cuerpo.preciosEnFinca,
  ajustesDeRenta: cuerpo.ajustesDeRenta?.map(({ motivo, ...ajuste }) => ({ ...ajuste, motivo: motivo ?? undefined })),
});

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CierresControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCierres) {}

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCiclo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      vista: vistaDe(solicitud),
    });

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: CierreSolicitado }>) => {
    const operador = operadorDe(solicitud);
    const { cicloId } = solicitud.params;
    return registrandoCierreSinCuadrar(solicitud.log, { empresaId: operador.empresaId, cicloId }, () =>
      this.casosDeUso.cerrar.ejecutar(operador, {
        cicloId,
        solicitud: solicitudDeCierre(solicitud.body),
        vista: vistaDe(solicitud),
      }),
    );
  };

  proponer = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: CierreSolicitado }>) =>
    this.casosDeUso.proponer.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitudDeCierre(solicitud.body),
      vista: vistaDe(solicitud),
    });

  reabrir = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: ReaperturaSolicitada }>) =>
    this.casosDeUso.reabrir.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      motivo: solicitud.body.motivo,
      vista: vistaDe(solicitud),
    });
}
