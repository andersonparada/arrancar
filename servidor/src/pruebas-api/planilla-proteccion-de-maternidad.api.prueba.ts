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
let soloVer: ClienteApi;
let soloEditar: ClienteApi;
let quienTermina: ClienteApi;

const RUTA = '/api/planilla/trabajadores';
const AVISO = { fechaDeAviso: '2026-06-01', fechaDeCertificacion: '2026-06-10', fechaProbableDeParto: '2026-11-01' };

async function nuevoTrabajador(): Promise<string> {
  const alta = await cuenta.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId: await nuevaPersona(cuenta) }),
  );
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return alta.cuerpo.trabajador.id as string;
}

const seccion = (id: string) => `${RUTA}/${id}/embarazo-y-lactancia`;
const terminar = (cliente: ClienteApi, id: string, cuerpo: Record<string, unknown>) =>
  cliente.post(`${RUTA}/${id}/terminar`, { fechaDeFin: '2026-12-01', confirmoSinInamovilidad: true, ...cuerpo });

const entradasDe = (registroId: string) =>
  comoPropietario<{ accion: string; recurso: string; motivo: string | null }>(
    'select accion, recurso, motivo from core.auditoria where registro_id = $1 order by creado_en',
    [registroId],
  );

async function registrar(trabajadorId: string, cambios: Record<string, unknown> = {}) {
  const respuesta = await verYEditar.post(seccion(trabajadorId), { ...AVISO, ...cambios });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Proteccion de maternidad',
    usuario: 'propietarioproteccion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(cuenta);
  const base = [
    'planilla.trabajadores.ver',
    'planilla.trabajadores.editar',
    'planilla.trabajadores.eliminar',
    'empresas.localidades.ver-todas',
    'planilla.grupos-de-pago.ver-todos',
  ];
  verYEditar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Ver',
    apellidos: 'Yeditar',
    permisos: [...base, 'planilla.embarazo-y-lactancia.ver', 'planilla.embarazo-y-lactancia.editar'],
  });
  soloVer = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Lector',
    apellidos: 'Solo',
    permisos: [...base, 'planilla.embarazo-y-lactancia.ver'],
  });
  soloEditar = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Escritor',
    apellidos: 'Solo',
    permisos: [...base, 'planilla.embarazo-y-lactancia.editar'],
  });
  quienTermina = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Quien',
    apellidos: 'Termina',
    permisos: [...base, 'planilla.montos.ver'],
  });
});

describe('la sección «Embarazo y lactancia» de la ficha', () => {
  it('se registra con su permiso, se lee sin guardarse en memoria y propone el fin de la lactancia desde el regreso a las labores', async () => {
    const id = await nuevoTrabajador();
    const registro = await registrar(id, { fechaRealDeParto: '2026-10-20' });

    const lectura = await soloVer.get(seccion(id));

    expect(lectura.estado).toBe(200);
    expect(lectura.cabeceras['cache-control']).toBe('private, no-store');
    expect(lectura.cuerpo.protecciones).toHaveLength(1);
    expect(lectura.cuerpo.protecciones[0]).toMatchObject({ id: registro.id, fechaFinDeLactancia: '2027-10-13' });
    expect(lectura.cuerpo.lactancia).toEqual({ descansoPostnatalDias: 54, mesesDeLaLey: 10, mesesPropuestos: 10 });
  });

  it('sin permiso es 403 aunque la persona no exista, y editar sin ver también', async () => {
    const id = await nuevoTrabajador();
    const inexistente = '8f1d9b1e-0000-4000-8000-000000000000';

    expect((await quienTermina.get(seccion(id))).estado).toBe(403);
    expect((await quienTermina.get(seccion(inexistente))).estado).toBe(403);
    expect((await soloEditar.post(seccion(id), AVISO)).estado).toBe(403);
    expect((await soloVer.post(seccion(id), AVISO)).estado).toBe(403);
  });

  it('ni la ficha, ni la lista, ni la persona traen nada de la protección', async () => {
    const id = await nuevoTrabajador();
    await registrar(id);

    const textos = [
      JSON.stringify((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo),
      JSON.stringify((await cuenta.propietario.get(RUTA)).cuerpo),
    ];

    for (const texto of textos) expect(texto).not.toMatch(/proteccion|embarazo|lactancia|fechaDeAviso|2026-06-01/i);
  });

  it('rechaza fechas incoherentes y una segunda protección vigente', async () => {
    const id = await nuevoTrabajador();
    await registrar(id);

    const repetida = await verYEditar.post(seccion(id), { ...AVISO, fechaDeAviso: '2026-07-01' });
    const incoherente = await verYEditar.post(seccion(await nuevoTrabajador()), {
      ...AVISO,
      fechaFinDeLactancia: '2027-01-01',
    });

    expect([repetida.estado, repetida.cuerpo.error.codigo]).toEqual([422, 'proteccion_vigente_ya_registrada']);
    expect([incoherente.estado, incoherente.cuerpo.error.codigo]).toEqual([400, 'proteccion_de_maternidad_invalida']);
  });

  it('corregir y anular piden motivo, y anular conserva el registro', async () => {
    const id = await nuevoTrabajador();
    const { id: proteccionId } = await registrar(id);
    const ruta = `${seccion(id)}/${proteccionId}`;

    const sinMotivo = await verYEditar.put(ruta, { ...AVISO, motivo: 'corta' });
    const corregida = await verYEditar.put(ruta, {
      ...AVISO,
      fechaProbableDeParto: '2026-12-01',
      motivo: 'La fecha probable cambió',
    });
    const anulada = await verYEditar.post(`${ruta}/anular`, { motivo: 'Se registró en otra persona' });

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_proteccion_requerido');
    expect(corregida.cuerpo.fechaProbableDeParto).toBe('2026-12-01');
    expect(anulada.estado).toBe(204);
    const lectura = await verYEditar.get(seccion(id));
    expect(lectura.cuerpo.protecciones[0].anuladaEn).not.toBeNull();
    const [conMotivo] = (await entradasDe(proteccionId)).filter((entrada) => entrada.accion === 'anular');
    expect(conMotivo?.motivo).toBe('Se registró en otra persona');
  });
});

describe('la auditoría de la protección', () => {
  it('registra crear, ver, corregir y anular con el id de la protección, nunca el de la persona', async () => {
    const id = await nuevoTrabajador();
    const { id: proteccionId } = await registrar(id);
    await soloVer.get(seccion(id));
    await verYEditar.post(`${seccion(id)}/${proteccionId}/cerrar`, { fecha: '2026-08-01' });

    const acciones = (await entradasDe(proteccionId)).map(({ accion, recurso }) => `${recurso}:${accion}`);
    const delTrabajador = await entradasDe(id);

    expect(acciones).toEqual([
      'planilla.embarazo-y-lactancia:crear',
      'planilla.embarazo-y-lactancia:ver',
      'planilla.embarazo-y-lactancia:cerrar',
    ]);
    expect(delTrabajador.filter(({ recurso }) => recurso === 'planilla.embarazo-y-lactancia')).toEqual([]);
  });

  it('es un recurso de auditoría permanente', async () => {
    const permanente = await comoPropietario<{ recurso: string }>(
      "select recurso from core.recursos_de_auditoria_permanente where recurso = 'planilla.embarazo-y-lactancia'",
      [],
    );

    expect(permanente).toHaveLength(1);
  });
});

describe('terminar la relación de una persona con protección registrada', () => {
  it('rechaza el despido sin autorización con una respuesta genérica, y con autorización pasa solo el justificado', async () => {
    const id = await nuevoTrabajador();
    const { id: proteccionId } = await registrar(id);
    const sinProteccion = await nuevoTrabajador();

    const rechazada = await terminar(quienTermina, id, { causaDeFin: 'despido_injustificado' });
    const control = await terminar(quienTermina, sinProteccion, { causaDeFin: 'despido_injustificado' });
    await verYEditar.post(`${seccion(id)}/${proteccionId}/autorizar`, {
      juzgado: 'Juzgado Segundo de Trabajo',
      expediente: '01234-2026-00001',
      fechaDeAutorizacion: '2026-11-20',
    });
    const injustificadaConAutorizacion = await terminar(quienTermina, id, { causaDeFin: 'despido_injustificado' });
    const autorizada = await terminar(quienTermina, id, { causaDeFin: 'despido_justificado' });

    expect([injustificadaConAutorizacion.estado, injustificadaConAutorizacion.cuerpo.error.codigo]).toEqual([
      422,
      'terminacion_con_proteccion_registrada',
    ]);
    expect([rechazada.estado, rechazada.cuerpo.error.codigo]).toEqual([422, 'terminacion_con_proteccion_registrada']);
    expect(JSON.stringify(rechazada.cuerpo)).not.toMatch(/embarazo|lactancia|2026-06-01/i);
    expect(control.estado).toBe(200);
    expect(autorizada.estado, JSON.stringify(autorizada.cuerpo)).toBe(200);
    const acciones = (await entradasDe(proteccionId)).map(({ accion }) => accion);
    expect(acciones).toContain('autorizar');
    expect(acciones).toContain('cerrar');
  });

  it('el lote lista a quienes están protegidas sin decir la causa y no toca a nadie', async () => {
    const protegida = await nuevoTrabajador();
    const libre = await nuevoTrabajador();
    await registrar(protegida);

    const lote = await quienTermina.post(`${RUTA}/terminar-en-lote`, {
      trabajadorIds: [protegida, libre],
      fechaDeFin: '2026-12-01',
      causaDeFin: 'despido_injustificado',
      confirmoSinInamovilidad: true,
    });

    expect([lote.estado, lote.cuerpo.error.codigo]).toEqual([422, 'terminacion_con_proteccion_registrada']);
    expect(lote.cuerpo.error.detalles.trabajadores).toEqual([protegida]);
    expect((await cuenta.propietario.get(`${RUTA}/${libre}`)).cuerpo.trabajador.activo).toBe(true);
  });

  it('con «avisar» el despido pasa con el aviso genérico', async () => {
    const id = await nuevoTrabajador();
    await registrar(id);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const clave = '/api/configuracion/planilla.terminacion.inamovilidad_sin_autorizacion';
    await entorno.soporte.put(clave, { nivel: 'empresa', valor: 'avisar', motivo: 'Prueba' });

    const respuesta = await terminar(quienTermina, id, { causaDeFin: 'despido_justificado' });
    await entorno.soporte.delete(`${clave}?nivel=empresa&motivo=Prueba`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.avisosDeLaTerminacion).toContain('terminacion_con_proteccion_registrada');
  });

  it('toda renuncia pide la casilla de constancia, tenga o no protección', async () => {
    const libre = await nuevoTrabajador();
    const protegida = await nuevoTrabajador();
    await registrar(protegida);

    const sinCasilla = await terminar(quienTermina, libre, { causaDeFin: 'renuncia' });
    const sinCasillaProtegida = await terminar(quienTermina, protegida, { causaDeFin: 'mutuo_acuerdo' });
    const conCasilla = await terminar(quienTermina, protegida, {
      causaDeFin: 'renuncia',
      confirmoRenunciaEscritaYVoluntaria: true,
    });

    expect(sinCasilla.cuerpo.error.codigo).toBe('constancia_de_renuncia_requerida');
    expect(sinCasillaProtegida.cuerpo.error.codigo).toBe('constancia_de_renuncia_requerida');
    expect(conCasilla.estado, JSON.stringify(conCasilla.cuerpo)).toBe(200);
  });

  it('no se elimina la ficha de quien tiene un registro, con el mismo código de cualquier otra causa', async () => {
    const id = await nuevoTrabajador();
    await registrar(id);

    const respuesta = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([422, 'trabajador_con_registros_que_conservar']);
  });
});
