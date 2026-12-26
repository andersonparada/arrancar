import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PagosControlador } from './pagos.controlador.js';
import {
  esquemaAnulacionDePago,
  esquemaAnulacionDeRetiro,
  esquemaCheques,
  esquemaConsultaDePagos,
  esquemaConsultaDeRetiros,
  esquemaCorreccionDePago,
  esquemaDeshacerEntrega,
  esquemaEntregas,
  esquemaLiquidacion,
  esquemaPagoSinBanco,
  esquemaParamsPago,
  esquemaParamsRetiro,
  esquemaReparto,
  esquemaRetiro,
  esquemaTransferencia,
} from './pagos.esquemas-http.js';
import type { RetirosControlador } from './retiros.controlador.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Planilla'];
const PAGOS = '/planilla/pagos';
const RETIROS = '/planilla/retiros';

/** Las cadenas de guardias se arman al registrar las rutas, cuando el registro de módulos ya existe. */
const guardias = () => ({
  ver: proteger({ permiso: 'planilla.pagos.ver' }),
  pagar: proteger({ permiso: 'planilla.pagos.pagar' }),
  anular: proteger({ permiso: 'planilla.pagos.anular' }),
});

/** Las formas de pagar: transferencia, cheques y efectivo sin banco. Cada una exige `planilla.pagos.pagar`. */
function rutasDeLasFormasDePago(app: Aplicacion, controlador: PagosControlador) {
  const { pagar } = guardias();
  app.post(`${PAGOS}/transferencia`, {
    schema: { tags, body: esquemaTransferencia },
    preHandler: pagar,
    handler: controlador.transferencia,
  });
  app.post(`${PAGOS}/cheques`, {
    schema: { tags, body: esquemaCheques },
    preHandler: pagar,
    handler: controlador.cheques,
  });
  app.post(`${PAGOS}/sin-banco`, {
    schema: { tags, body: esquemaPagoSinBanco },
    preHandler: pagar,
    handler: controlador.sinBanco,
  });
}

/** Marcar que cada persona recibió y deshacer la marca puesta por error. */
function rutasDeLasEntregas(app: Aplicacion, controlador: PagosControlador) {
  const { pagar, anular } = guardias();
  const conId = { tags, params: esquemaParamsPago };
  app.post(`${PAGOS}/:pagoId/entregas`, {
    schema: { ...conId, body: esquemaEntregas },
    preHandler: pagar,
    handler: controlador.entregar,
  });
  app.post(`${PAGOS}/:pagoId/entregas/deshacer`, {
    schema: { ...conId, body: esquemaDeshacerEntrega },
    preHandler: anular,
    handler: controlador.deshacerEntrega,
  });
}

/** Anular o corregir: la corrección exige además, en el caso de uso, pagar y sacar del dinero guardado. */
function rutasDeLoYaPagado(app: Aplicacion, controlador: PagosControlador) {
  const { anular } = guardias();
  const conId = { tags, params: esquemaParamsPago };
  app.post(`${PAGOS}/:pagoId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDePago },
    preHandler: anular,
    handler: controlador.anular,
  });
  app.post(`${PAGOS}/:pagoId/corregir`, {
    schema: { ...conId, body: esquemaCorreccionDePago },
    preHandler: anular,
    handler: controlador.corregir,
  });
}

/** Lo que se hace con un pago ya registrado: verlo, anularlo, marcar la entrega y pedir el archivo de la banca. */
function rutasDeUnPago(app: Aplicacion, controlador: PagosControlador) {
  const { ver } = guardias();
  const conId = { tags, params: esquemaParamsPago };
  app.get(PAGOS, {
    schema: { tags, querystring: esquemaConsultaDePagos },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${PAGOS}/:pagoId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  rutasDeLoYaPagado(app, controlador);
  rutasDeLasEntregas(app, controlador);
  app.get(`${PAGOS}/:pagoId/archivo-de-banca`, {
    schema: conId,
    // El archivo es el instrumento de pago, con las cuentas completas: soporte tampoco lo descarga.
    preHandler: proteger({ permiso: 'planilla.pagos.pagar', soporte: 'nunca' }),
    handler: controlador.archivoDeBanca,
  });
}

/** Ver los retiros de efectivo. */
function consultasDeRetiros(app: Aplicacion, controlador: RetirosControlador) {
  const { ver } = guardias();
  const conId = { tags, params: esquemaParamsRetiro };
  app.get(RETIROS, {
    schema: { tags, querystring: esquemaConsultaDeRetiros },
    preHandler: ver,
    handler: controlador.listar,
  });
  app.get(`${RETIROS}/:retiroId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
}

/** Abrir, repartir, liquidar y anular los retiros de efectivo. */
function rutasDeLosRetiros(app: Aplicacion, controlador: RetirosControlador) {
  const { pagar } = guardias();
  const conId = { tags, params: esquemaParamsRetiro };
  consultasDeRetiros(app, controlador);
  app.post(RETIROS, { schema: { tags, body: esquemaRetiro }, preHandler: pagar, handler: controlador.abrir });
  app.post(`${RETIROS}/:retiroId/repartir`, {
    schema: { ...conId, body: esquemaReparto },
    preHandler: pagar,
    handler: controlador.repartir,
  });
  app.post(`${RETIROS}/:retiroId/liquidar`, {
    schema: { ...conId, body: esquemaLiquidacion },
    preHandler: pagar,
    handler: controlador.liquidar,
  });
  app.post(`${RETIROS}/:retiroId/anular`, {
    schema: { ...conId, body: esquemaAnulacionDeRetiro },
    preHandler: guardias().anular,
    handler: controlador.anular,
  });
}

/** Cada ruta exige el permiso de su acción real (`ver`, `pagar` o `anular`). */
export function rutasDePagos(pagos: PagosControlador, retiros: RetirosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLasFormasDePago(app, pagos);
    rutasDeUnPago(app, pagos);
    rutasDeLosRetiros(app, retiros);
  };
}
