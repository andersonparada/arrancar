import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import type { EscenarioDeTrabajadores } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let verYEditar: ClienteApi;
let sinVer: ClienteApi;

const RUTA = '/api/planilla/trabajadores';
const AVISO = { fechaDeAviso: '2026-06-01', fechaDeCertificacion: '2026-06-10', fechaProbableDeParto: '2026-11-01' };
const SECCION = (id: string) => `${RUTA}/${id}/embarazo-y-lactancia`;

async function nuevoTrabajador(relacion: Record<string, unknown> = {}): Promise<string> {
  const alta = await cuenta.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }, { relacion }),
  );
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return alta.cuerpo.trabajador.id as string;
}

async function protegida(): Promise<{ id: string; proteccionId: string }> {
  const id = await nuevoTrabajador();
  const respuesta = await verYEditar.post(SECCION(id), AVISO);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { id, proteccionId: respuesta.cuerpo.id as string };
}

const intentosDe = (proteccionId: string) =>
  comoPropietario<{ accion: string; recurso: string; anterior: Record<string, unknown>; usuario_id: string | null }>(
    "select accion, recurso, anterior, usuario_id from core.auditoria where registro_id = $1 and accion = 'intento_de_terminar'",
    [proteccionId],
  );

const terminar = (cliente: ClienteApi, id: string, cuerpo: Record<string, unknown>) =>
  cliente.post(`${RUTA}/${id}/terminar`, { fechaDeFin: '2026-12-01', confirmoSinInamovilidad: true, ...cuerpo });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Terminacion sin oraculo',
    usuario: 'propietariosinoraculo',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  const base = [
    'planilla.trabajadores.ver',
    'planilla.trabajadores.editar',
    'empresas.localidades.ver-todas',
    'planilla.grupos-de-pago.ver-todos',
  ];
  verYEditar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Ver',
    apellidos: 'Yeditar',
    permisos: [...base, 'planilla.embarazo-y-lactancia.ver', 'planilla.embarazo-y-lactancia.editar'],
  });
  sinVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Ver',
    permisos: base,
  });
});

describe('la terminación no sirve de oráculo de la protección registrada (H3)', () => {
  it('un lote con una persona protegida y otra contratada después de la fecha de fin responde el error de dominio', async () => {
    const { id } = await protegida();
    const contratadaDespues = await nuevoTrabajador({ fechaDeInicio: '2026-12-10', fechaDeFinEstimada: '2027-03-01' });

    const lote = await sinVer.post(`${RUTA}/terminar-en-lote`, {
      trabajadorIds: [id, contratadaDespues],
      fechaDeFin: '2026-12-01',
      causaDeFin: 'despido_injustificado',
      confirmoSinInamovilidad: true,
    });

    expect(lote.estado).toBe(400);
    expect(lote.cuerpo.error.codigo).not.toBe('terminacion_con_proteccion_registrada');
    expect(JSON.stringify(lote.cuerpo)).not.toContain(id);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.trabajador.activo).toBe(true);
  });

  it('lo mismo en la terminación individual: si algo más falla, no se revela la protección', async () => {
    const { id } = await protegida();
    const posterior = { ...altaDeTrabajador(escenario).condicion, vigenteDesde: '2026-12-20' };
    await cuenta.propietario.post(`${RUTA}/${id}/condiciones`, posterior);

    const respuesta = await terminar(sinVer, id, { causaDeFin: 'despido_injustificado' });

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).not.toBe('terminacion_con_proteccion_registrada');
  });

  it('un rechazo deja su entrada en la auditoría aunque la transacción se deshaga, sin la causa médica', async () => {
    const { id, proteccionId } = await protegida();
    const otra = await protegida();

    const individual = await terminar(sinVer, id, { causaDeFin: 'despido_injustificado' });
    const lote = await sinVer.post(`${RUTA}/terminar-en-lote`, {
      trabajadorIds: [otra.id],
      fechaDeFin: '2026-12-01',
      causaDeFin: 'despido_justificado',
      confirmoSinInamovilidad: true,
    });

    expect(individual.cuerpo.error.codigo).toBe('terminacion_con_proteccion_registrada');
    expect(lote.cuerpo.error.codigo).toBe('terminacion_con_proteccion_registrada');
    const [intento] = await intentosDe(proteccionId);
    expect(intento).toMatchObject({
      recurso: 'planilla.embarazo-y-lactancia',
      anterior: { trabajadorId: id, causaDeFin: 'despido_injustificado', fechaDeFin: '2026-12-01' },
    });
    expect(intento?.usuario_id).not.toBeNull();
    expect(await intentosDe(otra.proteccionId)).toHaveLength(1);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo.trabajador.activo).toBe(true);
  });

  it('la fecha de fin no puede ser anterior a la fecha en que quedó firme la autorización', async () => {
    const { id, proteccionId } = await protegida();
    await verYEditar.post(`${SECCION(id)}/${proteccionId}/autorizar`, {
      juzgado: 'Juzgado Segundo de Trabajo',
      expediente: '01234-2026-00002',
      fechaDeAutorizacion: '2026-12-10',
    });

    const antes = await terminar(sinVer, id, { causaDeFin: 'despido_justificado', fechaDeFin: '2026-12-05' });
    const despues = await terminar(sinVer, id, { causaDeFin: 'despido_justificado', fechaDeFin: '2026-12-10' });

    expect([antes.estado, antes.cuerpo.error.codigo]).toEqual([422, 'fecha_de_fin_anterior_a_la_autorizacion']);
    expect(await intentosDe(proteccionId)).toHaveLength(1);
    expect(despues.estado, JSON.stringify(despues.cuerpo)).toBe(200);
  });
});

describe('el límite de frecuencia de la terminación', () => {
  it('permite 10 solicitudes por minuto por usuario, entre la individual y el lote, y la 11 es 429', async () => {
    const limitado = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Limitado',
      apellidos: 'Terminador',
      permisos: ['planilla.trabajadores.ver', 'planilla.trabajadores.editar'],
    });
    const id = '8f1d9b1e-0000-4000-8000-000000000001';

    const estados: number[] = [];
    for (let i = 0; i < 11; i += 1)
      estados.push((await terminar(limitado, id, { causaDeFin: 'fallecimiento' })).estado);

    expect(estados.slice(0, 10).every((estado) => estado !== 429)).toBe(true);
    expect(estados[10]).toBe(429);
  });
});
