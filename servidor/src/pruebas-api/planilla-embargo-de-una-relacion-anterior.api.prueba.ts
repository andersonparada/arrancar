import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

/** PL-8f, decisión 4 del 2026-12-21: la ficha avisa, al recontratar, que hay un embargo de una relación anterior. */
import { oficioDe } from './planilla-descuentos.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const VIGENTE = 'embargo_vigente_de_una_relacion_anterior';
const CON_SALDO = 'embargo_terminado_con_saldo_de_una_relacion_anterior';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;

let beneficiarioId: string;

const embargoDe = (trabajadorId: string, fechaDeInicio: string) => ({
  trabajadorId,
  clase: 'embargo_comun',
  forma: 'cuota',
  cuota: '100.00',
  fechaDeInicio,
  juzgado: 'Juzgado Primero de Familia',
  expediente: '01234-2026-00001',
  fechaDeNotificacion: fechaDeInicio,
  enLaLiquidacion: 'no_alcanza',
  beneficiarioTerceroId: beneficiarioId,
  ...oficioDe({ fechaDeNotificacion: fechaDeInicio }),
});

/** Una persona con su relación terminada el 30 de abril y, si se pide, un embargo que empezó en esa relación. */
async function trabajadorQueTermino(embargoDesde: string | null = null): Promise<{ id: string; embargoId: string }> {
  const alta = await cuenta.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  const id: string = alta.cuerpo.trabajador.id;
  const embargo = embargoDesde === null ? null : await crearEmbargo(embargoDe(id, embargoDesde));
  expect(embargo?.estado ?? 201, JSON.stringify(embargo?.cuerpo)).toBe(201);
  const terminada = await cuenta.propietario.post(`${RUTA}/${id}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: '2026-04-30',
    causaDeFin: 'renuncia',
    constaPorEscrito: true,
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
  return { id, embargoId: embargo?.cuerpo.id ?? '' };
}

const crearEmbargo = (cuerpo: Record<string, unknown>) => cuenta.propietario.post('/api/planilla/descuentos', cuerpo);

const recontratar = (id: string) =>
  cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
    relacion: {
      ...altaDeTrabajador(escenario).relacion,
      fechaDeInicio: '2026-09-01',
      fechaDeFinEstimada: '2026-12-15',
    },
    condicion: altaDeTrabajador(escenario).condicion,
  });

const avisosDe = async (id: string): Promise<string[]> => (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.avisos;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Embargo de una relación anterior',
    usuario: 'propietarioembargoanterior',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  beneficiarioId = await nuevaPersona(cuenta);
});

describe('aviso de un embargo de una relación anterior', () => {
  it('al recontratar a quien tiene un embargo vigente de la relación anterior, la alta y la ficha avisan', async () => {
    const { id } = await trabajadorQueTermino('2026-03-10');
    expect(await avisosDe(id)).not.toContain(VIGENTE);

    const reingreso = await recontratar(id);

    expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
    expect(reingreso.cuerpo.avisos).toContain(VIGENTE);
    expect(reingreso.cuerpo.avisos).not.toContain(CON_SALDO);
    expect(await avisosDe(id)).toContain(VIGENTE);
  });

  it('un embargo que empezó con la relación nueva no es de una relación anterior', async () => {
    const { id } = await trabajadorQueTermino();
    await recontratar(id);

    const nuevo = await crearEmbargo(embargoDe(id, '2026-09-15'));

    expect(nuevo.estado, JSON.stringify(nuevo.cuerpo)).toBe(201);
    expect(await avisosDe(id)).not.toContain(VIGENTE);
  });

  it('un embargo anulado de la relación anterior no avisa', async () => {
    const { id, embargoId } = await trabajadorQueTermino('2026-03-10');
    const anulado = await cuenta.propietario.post(`/api/planilla/descuentos/${embargoId}/anular`, {
      motivo: 'El juzgado lo levantó',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);

    const reingreso = await recontratar(id);

    expect(reingreso.cuerpo.avisos).not.toContain(VIGENTE);
  });

  it('quien solo ve la localidad nueva recibe el aviso aunque el embargo esté en la anterior (RLS)', async () => {
    const otra = await prepararEscenario(cuenta);
    const { id } = await trabajadorQueTermino('2026-03-10');
    const reingreso = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
      relacion: {
        ...altaDeTrabajador(otra).relacion,
        fechaDeInicio: '2026-09-01',
        fechaDeFinEstimada: '2026-12-15',
      },
      condicion: altaDeTrabajador(otra).condicion,
    });
    expect(reingreso.estado, JSON.stringify(reingreso.cuerpo)).toBe(200);
    const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Localidad nueva',
      permisos: [
        'planilla.trabajadores.ver',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver',
        'planilla.descuentos.ver',
      ],
    });
    const usuarioId = (await limitado.get('/api/sesion')).cuerpo.usuario.id as string;
    const acceso = await cuenta.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [otra.localidadId],
    });
    expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBeLessThan(300);

    const ficha = await limitado.get(`${RUTA}/${id}`);

    expect(ficha.estado, JSON.stringify(ficha.cuerpo)).toBe(200);
    expect(ficha.cuerpo.avisos).toContain(VIGENTE);
    const embargos = await limitado.get('/api/planilla/descuentos');
    expect(JSON.stringify(embargos.cuerpo)).not.toContain('01234-2026-00001');
  });
});
