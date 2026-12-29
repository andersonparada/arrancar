import Fastify, { type RouteOptions } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { beforeAll, describe, expect, it } from 'vitest';
import { registrarRutas } from '../aplicacion.js';
import { proteccionDe, type OpcionesProteccion } from './core/compartido/http/guardias.js';
import { anotaElIntento } from './core/compartido/http/rastreo-de-escrituras.js';
import { establecerRegistroModulos } from './core/modulos-sistema/registro-global.js';
import { RegistroModulos } from './core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from './indice.js';

/**
 * Las excepciones a la regla de soporte, ruta por ruta: una ruta nueva de estas clases falla aquí hasta que alguien la
 * decida (SOP-1, `docs/modulos/diseno-rls-de-core.md`).
 */
const MARCADAS = {
  consulta: [
    'POST /bancos/cheques/sugerir-concepto',
    'POST /bancos/notas/sugerir-concepto',
    'POST /cuentas-por-cobrar/lotes-vencidos/descarga',
    'POST /cuentas-por-cobrar/lotes-vencidos/entrega',
    'POST /cuentas-por-cobrar/lotes-vencidos/venta',
    'POST /cultivos/ciclos/:cicloId/cierre/propuesta',
    'POST /libro-de-compras/documentos/calcular',
    'POST /libro-de-compras/dte-recibidos/vista-previa',
    'POST /planilla/dias-de-cuadrilla/posibles-duplicados',
    'POST /planilla/jornadas-de-cuadrilla/:jornadaId/posibles-duplicados',
  ],
  configura: [
    'PATCH /bancos/chequeras/:chequeraId/formato',
    'POST /bancos/chequeras/:chequeraId/adoptar',
    'POST /bancos/chequeras/:chequeraId/probado',
    'PUT /bancos/saldos-iniciales/:cuentaBancariaId',
  ],
  nunca: [
    'DELETE /bancos/saldos-iniciales/global/:movimientoId',
    'GET /planilla/pagos/:pagoId/archivo-de-banca',
    'POST /bancos/saldos-iniciales',
    'POST /contabilidad/periodos/:ejercicio/:mes/regenerar',
    'POST /cuentas-por-cobrar/devoluciones/:id/constancia',
    'POST /cuentas-por-pagar/contrasenas/:id/impresiones',
    'POST /cultivos/ciclos/:cicloId/presupuesto/importar',
    'POST /cultivos/ciclos/:cicloId/producciones-esperadas/importar',
    'POST /planilla/autorizaciones-de-embargos/:autorizacionId/retirar',
    'PUT /bancos/saldos-iniciales/global/:movimientoId',
  ],
};
/** Escrituras que no llevan la regla: la sesión, la contraseña propia y subir un archivo. */
const SIN_PERMISO_NI_MODULO = [
  'POST /archivos',
  'POST /autenticacion/cerrar-sesion',
  'POST /autenticacion/iniciar-sesion',
  'POST /sesion/avisos/:id/entendido',
  'PUT /sesion/contrasena',
  'PUT /sesion/empresa-activa',
];
const SOLO_CON_VER = [
  'POST /cuentas-por-cobrar/devoluciones/:id/constancia',
  'POST /cuentas-por-pagar/contrasenas/:id/impresiones',
  'POST /cultivos/catalogos/aviso-de-ganado',
  'POST /planilla/autorizaciones-de-embargos/:autorizacionId/retirar',
  'POST /planilla/conceptos/probar-formula',
];

interface Ruta {
  nombre: string;
  escribe: boolean;
  protecciones: OpcionesProteccion[];
  /** Lleva el `preHandler` del rastro de soporte. */
  anota: boolean;
}

let rutas: Ruta[];

function rutaDe(opciones: RouteOptions, metodo: string): Ruta {
  const manejadores = [opciones.preHandler ?? []].flat();
  return {
    nombre: `${metodo} ${opciones.url.replace(/^\/api/, '')}`,
    escribe: metodo !== 'GET' && metodo !== 'HEAD',
    protecciones: manejadores.flatMap((manejador) => proteccionDe(manejador) ?? []),
    anota: manejadores.some((manejador) => anotaElIntento(manejador)),
  };
}

beforeAll(async () => {
  establecerRegistroModulos(new RegistroModulos(definicionesModulos));
  const app = Fastify();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.decorate('rateLimit', () => async () => undefined);
  app.decorate('createRateLimit', () => async () => ({ isAllowed: true }) as never);
  const registradas: RouteOptions[] = [];
  app.addHook('onRoute', (ruta) => void registradas.push(ruta));
  // Las rutas reales, con el rastro tal como lo pone la aplicación.
  await registrarRutas(app);
  await app.ready();
  rutas = registradas.flatMap((opciones) => [opciones.method].flat().map((metodo) => rutaDe(opciones, metodo)));
  await app.close();
});

const nombres = (cumple: (ruta: Ruta) => boolean) =>
  [...new Set(rutas.filter(cumple).map((ruta) => ruta.nombre))].sort();

const marcasDe = (ruta: Ruta) => new Set(ruta.protecciones.map((proteccion) => proteccion.soporte));

describe('la regla de soporte en las rutas', () => {
  it.each(['consulta', 'configura', 'nunca'] as const)('las rutas marcadas «%s» son exactamente estas', (marca) => {
    const marcadas = nombres((ruta) => marcasDe(ruta).has(marca) && !ruta.nombre.startsWith('HEAD '));

    expect(marcadas).toEqual([...MARCADAS[marca]].sort());
  });

  it('en una ruta marcada, todas sus guardias llevan la misma marca', () => {
    expect(nombres((ruta) => marcasDe(ruta).size > 1)).toEqual([]);
  });

  it('ninguna escritura vuelve a proteger sin permiso, que le devolvería todos a soporte', () => {
    const conSegunda = (ruta: Ruta) => ruta.escribe && ruta.protecciones.slice(1).some((p) => !p.permiso);

    expect(nombres(conSegunda)).toEqual([]);
  });

  it('las escrituras sin permiso ni módulo son solo las de la sesión y las de archivos', () => {
    const sueltas = (ruta: Ruta) =>
      ruta.escribe && ruta.protecciones.every((p) => !p.permiso && !p.modulo && !p.soloSuperacceso);

    expect(nombres(sueltas)).toEqual(SIN_PERMISO_NI_MODULO);
  });

  it('las escrituras que solo piden ver son las ya decididas', () => {
    const soloVer = (ruta: Ruta) => {
      const permisos = ruta.protecciones.flatMap((p) => p.permiso ?? []);
      return ruta.escribe && permisos.length > 0 && permisos.every((p) => p.endsWith('.ver'));
    };

    expect(nombres(soloVer)).toEqual(SOLO_CON_VER);
  });

  it('toda escritura con guardia deja el rastro de soporte', () => {
    const sinRastro = (ruta: Ruta) => ruta.escribe && ruta.protecciones.length > 0 && !ruta.anota;

    expect(nombres(sinRastro)).toEqual([]);
    expect(nombres((ruta) => ruta.escribe && ruta.anota).length).toBeGreaterThan(800);
  });

  it('solo la sesión y el cambio de la contraseña propia sirven con una contraseña pendiente', () => {
    const conPendiente = (ruta: Ruta) =>
      !ruta.nombre.startsWith('HEAD ') && ruta.protecciones.some((p) => p.conContrasenaPendiente);

    expect(nombres(conPendiente)).toEqual(['GET /sesion', 'PUT /sesion/contrasena', 'PUT /sesion/empresa-activa']);
  });
});
