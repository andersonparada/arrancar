import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  rastroDe,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
/** Con estos dos permisos la localidad y el grupo de pago no limitan lo que se ve. */
const VER_TODO = ['empresas.localidades.ver-todas', 'planilla.grupos-de-pago.ver-todos'];
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;

/** Un escenario nuevo con una persona sin usar. */
const conPersonaNueva = async () => ({ ...escenario, terceroId: await nuevaPersona(cuenta) });

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Trabajadores', usuario: 'propietariotrabajadores', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Trabajadores ajena',
    usuario: 'propietariotrabajajena',
    modulos,
  });
  escenario = await prepararEscenario(cuenta);
});

describe('alta de trabajadores por API', () => {
  it('da de alta a la persona con su relación y su condición copiada del puesto', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));

    expect(respuesta.estado).toBe(201);
    const { trabajador, relaciones, condiciones, avisos } = respuesta.cuerpo;
    expect(trabajador).toMatchObject({ activo: true, localidadId: escenario.localidadId, datosIncompletos: false });
    expect(trabajador.codigo).toMatch(/^T\d{5}$/);
    expect(relaciones).toHaveLength(1);
    expect(condiciones[0]).toMatchObject({
      salarioBase: '110.00',
      unidadDelSalario: 'dia',
      vigenteHasta: null,
      ajustada: false,
    });
    expect(condiciones[0].conceptos.length).toBeGreaterThan(0);
    expect(avisos).toContain('sin_igss');
    expect((await cuenta.propietario.get(`${RUTA}/${trabajador.id}`)).cuerpo.trabajador).toEqual(trabajador);
    expect((await rastroDe('planilla.trabajadores', trabajador.id)).map((r) => r.accion)).toEqual(['crear']);
  });

  it('una persona no es trabajadora dos veces', async () => {
    const mismo = await conPersonaNueva();
    await cuenta.propietario.post(RUTA, altaDeTrabajador(mismo));

    const repetido = await cuenta.propietario.post(RUTA, altaDeTrabajador(mismo));

    expect(repetido.estado).toBe(409);
  });

  it('rechaza al menor de edad y exige la declaración si no se sabe la fecha de nacimiento', async () => {
    const menor = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), { trabajador: { fechaDeNacimiento: '2012-01-01' } }),
    );
    const sinFecha = altaDeTrabajador(await conPersonaNueva(), { trabajador: { fechaDeNacimiento: null } });

    expect(menor.estado).toBe(400);
    expect(menor.cuerpo.error.codigo).toBe('edad_minima');
    expect((await cuenta.propietario.post(RUTA, sinFecha)).cuerpo.error.codigo).toBe('mayoria_de_edad_requerida');
    const declarado = await cuenta.propietario.post(RUTA, { ...sinFecha, declaraMayoriaDeEdad: true });
    expect(declarado.estado).toBe(201);
    expect(declarado.cuerpo.trabajador.mayoriaDeclarada).toBe(true);
  });

  it('sin afiliar al IGSS exige el motivo, y la cuenta bancaria exige el DPI de la persona', async () => {
    const sinMotivo = altaDeTrabajador(await conPersonaNueva(), { trabajador: { motivoSinIgss: null } });
    const sinDpi = { ...(await conPersonaNueva()), terceroId: await nuevaPersona(cuenta, { dpi: null }) };
    const conCuenta = altaDeTrabajador(sinDpi, {
      trabajador: {
        formaDePago: 'transferencia',
        cuenta: { banco: 'Banrural', tipoDeCuenta: 'monetaria', numeroDeCuenta: '3012345678' },
      },
    });

    expect((await cuenta.propietario.post(RUTA, sinMotivo)).cuerpo.error.codigo).toBe('motivo_sin_igss_requerido');
    expect((await cuenta.propietario.post(RUTA, conCuenta)).cuerpo.error.codigo).toBe('cuenta_sin_dpi');
  });

  it('el puesto inactivo, la localidad ajena y la persona de otra cuenta no se admiten', async () => {
    const inactivo = await cuenta.propietario.post('/api/planilla/puestos', {
      ...(await cuenta.propietario.get(`/api/planilla/puestos/${escenario.puestoId}`)).cuerpo,
      nombre: 'Puesto que se inactiva',
    });
    await cuenta.propietario.post(`/api/planilla/puestos/${inactivo.cuerpo.id}/inactivar`);
    const ajeno = await prepararEscenario(otraCuenta);

    const conInactivo = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), { condicion: { puestoId: inactivo.cuerpo.id } }),
    );
    const conLocalidadAjena = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), { condicion: { localidadId: ajeno.localidadId } }),
    );
    const conPersonaAjena = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador({ ...escenario, terceroId: ajeno.terceroId }),
    );

    expect(conInactivo.cuerpo.error.codigo).toBe('puesto_inactivo');
    expect(conLocalidadAjena.estado).toBe(404);
    expect(conPersonaAjena.estado).toBe(404);
  });
});

describe('montos y cuenta bancaria', () => {
  it('sin ver montos salen en blanco y no se pueden escribir; la cuenta sale enmascarada', async () => {
    const completo = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), {
        trabajador: {
          formaDePago: 'transferencia',
          cuenta: { banco: 'Banrural', tipoDeCuenta: 'monetaria', numeroDeCuenta: '3012345678' },
        },
      }),
    );
    const sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Montos',
      permisos: [...VER_TODO, 'planilla.trabajadores.ver', 'planilla.trabajadores.crear'],
    });
    const id = completo.cuerpo.trabajador.id;

    const ficha = (await sinMontos.get(`${RUTA}/${id}`)).cuerpo;
    expect(ficha.condiciones[0]).toMatchObject({ salarioBase: null, unidadDelSalario: null });
    expect(ficha.condiciones[0].conceptos.every((c: { valor: unknown }) => c.valor === null)).toBe(true);
    expect(ficha.trabajador.cuenta.numeroDeCuenta).not.toContain('3012345678');
    expect(ficha.trabajador.cuenta.numeroDeCuenta.endsWith('5678')).toBe(true);
    const conSalario = altaDeTrabajador(await conPersonaNueva(), { condicion: { ajustes: { salarioBase: '150' } } });
    const rechazada = await sinMontos.post(RUTA, conSalario);
    expect([rechazada.estado, rechazada.cuerpo.error.codigo]).toEqual([400, 'montos_sin_permiso']);
    const conCuenta = altaDeTrabajador(await conPersonaNueva(), {
      trabajador: {
        formaDePago: 'transferencia',
        cuenta: { banco: 'BI', tipoDeCuenta: 'ahorro', numeroDeCuenta: '1234567' },
      },
    });
    expect((await sinMontos.post(RUTA, conCuenta)).estado).toBe(403);
  });

  it('el rastro del trabajador no entrega la cuenta a quien no puede verla', async () => {
    const completo = await cuenta.propietario.post(
      RUTA,
      altaDeTrabajador(await conPersonaNueva(), {
        trabajador: {
          formaDePago: 'transferencia',
          cuenta: { banco: 'BI', tipoDeCuenta: 'ahorro', numeroDeCuenta: '987654321' },
        },
      }),
    );
    const id = completo.cuerpo.trabajador.id;
    const antes = (await rastroDe('planilla.trabajadores', id))[0]!.anterior;

    expect(JSON.stringify(antes)).not.toContain('987654321');
  });
});

const FIN = { confirmoSinInamovilidad: true, confirmoRenunciaEscritaYVoluntaria: true, fechaDeFin: '2026-04-30' };
const terminar = (id: string, cuerpo: object) =>
  cuenta.propietario.post(`${RUTA}/${id}/terminar`, { ...FIN, ...cuerpo });

describe('relación laboral', () => {
  it('termina la relación, la reabre y permite el reingreso', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const id = creado.cuerpo.trabajador.id;

    const terminado = await terminar(id, { causaDeFin: 'fin_de_plazo_u_obra' });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    expect(terminado.cuerpo.trabajador.activo).toBe(false);
    expect(terminado.cuerpo.condiciones[0].vigenteHasta).toBe('2026-04-30');
    const reabierto = await cuenta.propietario.post(`${RUTA}/${id}/anular-terminacion`);
    expect(reabierto.cuerpo.trabajador.activo).toBe(true);
    expect(reabierto.cuerpo.condiciones[0].vigenteHasta).toBeNull();

    await terminar(id, { causaDeFin: 'renuncia', constaPorEscrito: true });
    const traslape = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
      relacion: altaDeTrabajador(escenario).relacion,
      condicion: altaDeTrabajador(escenario).condicion,
    });
    const reingreso = await cuenta.propietario.post(`${RUTA}/${id}/relaciones`, {
      relacion: {
        ...altaDeTrabajador(escenario).relacion,
        fechaDeInicio: '2026-09-01',
        fechaDeFinEstimada: '2026-12-15',
      },
      condicion: altaDeTrabajador(escenario).condicion,
    });

    expect(traslape.estado).toBe(422);
    expect(reingreso.estado).toBe(200);
    expect(reingreso.cuerpo.relaciones).toHaveLength(2);
    expect((await rastroDe('planilla.trabajadores', id)).map((r) => r.accion)).toEqual([
      'crear',
      'cerrar',
      'reabrir',
      'cerrar',
      'crear',
    ]);
  });

  it('una condición nueva cierra la vigente el día anterior; solo la última se elimina y reabre la anterior', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const id = creado.cuerpo.trabajador.id;
    const nueva = {
      ...altaDeTrabajador(escenario).condicion,
      vigenteDesde: '2026-04-01',
      ajustes: { salarioBase: '125' },
    };

    const cambiada = await cuenta.propietario.post(`${RUTA}/${id}/condiciones`, nueva);
    expect(cambiada.estado, JSON.stringify(cambiada.cuerpo)).toBe(200);
    const [reciente, primera] = cambiada.cuerpo.condiciones;
    const sinSalida = await cuenta.propietario.delete(`/api/planilla/condiciones/${primera.id}`);
    const eliminada = await cuenta.propietario.delete(`/api/planilla/condiciones/${reciente.id}`);

    expect(reciente).toMatchObject({ salarioBase: '125.00', ajustada: true, vigenteHasta: null });
    expect(primera.vigenteHasta).toBe('2026-03-31');
    expect(sinSalida.estado).toBe(422);
    expect(eliminada.cuerpo.condiciones).toHaveLength(1);
    expect(eliminada.cuerpo.condiciones[0]).toMatchObject({ salarioBase: '110.00', vigenteHasta: null });
    expect((await rastroDe('planilla.condiciones', reciente.id)).map((r) => r.accion)).toEqual(['crear', 'eliminar']);
  });

  it('se elimina el trabajador sin recibos con su rastro y se lleva sus relaciones y condiciones', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const id = creado.cuerpo.trabajador.id;

    const eliminado = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).estado).toBe(404);
    expect((await rastroDe('planilla.trabajadores', id)).map((r) => r.accion)).toEqual(['crear', 'eliminar']);
  });
});

describe('quién ve a los trabajadores', () => {
  it('otra cuenta no los ve', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));

    expect((await otraCuenta.propietario.get(`${RUTA}/${creado.cuerpo.trabajador.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toEqual([]);
  });

  it('quien no tiene la localidad ni el grupo asignados no ve al trabajador', async () => {
    const creado = await cuenta.propietario.post(RUTA, altaDeTrabajador(await conPersonaNueva()));
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Lee',
      apellidos: 'Trabajadores',
      permisos: ['planilla.trabajadores.ver'],
    });

    expect((await lector.get(RUTA)).cuerpo).toEqual([]);
    expect((await lector.get(`${RUTA}/${creado.cuerpo.trabajador.id}`)).estado).toBe(404);
  });

  it('cada acción exige su permiso', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Ve',
      permisos: ['planilla.trabajadores.ver'],
    });
    const altaRapida = {
      ...escenario,
      claveDeIdempotencia: randomUUID(),
      fechaDeInicio: '2026-03-02',
      personas: [{ nombres: 'Ana', sexo: 'F', vecindadDepartamentoCodigo: '01', vecindadMunicipioCodigo: '01' }],
    };
    expect((await lector.post(RUTA, altaDeTrabajador(escenario))).estado).toBe(403);
    expect((await lector.post(`${RUTA}/alta-rapida`, altaRapida)).estado).toBe(403);
    expect((await lector.delete(`${RUTA}/${escenario.puestoId}`)).estado).toBe(403);
  });
});
