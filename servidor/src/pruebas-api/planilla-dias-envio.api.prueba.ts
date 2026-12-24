import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { personaNueva } from './planilla-cuadrillas.soporte.js';
import * as dias from './planilla-dias.soporte.js';

/** PL-DIA-5b: la clave con otro contenido, el borrador, el alta desde el día y lo que se rechaza. */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
let caporal: ClienteApi;

const nueva = () => dias.nuevaCuadrilla(de.cuenta, de.escenario);
const dia = (datos: Parameters<typeof dias.cuerpoDelDia>[1]) => dias.cuerpoDelDia(de.escenario, datos);
const guardar = (cuerpo: unknown, cliente: ClienteApi = de.cuenta.propietario) =>
  cliente.post(dias.RUTA_DE_DIAS, cuerpo);
const consulta = (cuadrillaId: string, fecha: string) =>
  `cuadrillaId=${cuadrillaId}&localidadId=${de.escenario.localidadId}&fecha=${fecha}`;
const pantalla = async (cliente: ClienteApi, cuadrillaId: string, fecha: string) =>
  (await cliente.get(`${dias.RUTA_DE_DIAS}/pantalla?${consulta(cuadrillaId, fecha)}`)).cuerpo;

const persona = (ref: string, cambios: Record<string, unknown> = {}) => ({
  ref,
  personaNueva: personaNueva(),
  situacion: 'presente',
  ...cambios,
});

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día enviado', 'propietariodiaenviado');
  caporal = await crearUsuarioConPermisos(entorno, de.cuenta, {
    nombres: 'Caporal',
    apellidos: 'Sin altas',
    permisos: [
      'planilla.dias-de-cuadrilla.crear',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
}, 120_000);

describe('el envío', () => {
  it('la misma clave con otro contenido responde 409 y no cambia nada', async () => {
    const cuerpo = dia({ cuadrillaId: await nueva(), fecha: '2026-03-02', personas: [dias.presente(de.gente[1]!)] });
    expect((await guardar(cuerpo)).estado).toBe(201);

    const otro = await guardar({ ...cuerpo, personas: [dias.presente(de.gente[2]!)] });

    expect(otro.estado).toBe(409);
    expect(otro.cuerpo.error.codigo).toBe('clave_con_otro_contenido');
  });

  it('rechaza «vino unas horas», también si pasan de la jornada: el excedente no se pierde en silencio', async () => {
    const cuerpo = dia({
      cuadrillaId: await nueva(),
      fecha: '2026-03-02',
      personas: [dias.presente(de.gente[3]!, { horas: '10' })],
    });

    const respuesta = await guardar(cuerpo);

    expect(respuesta.estado).toBe(400);
    expect(JSON.stringify(respuesta.cuerpo)).toContain('todavía no está disponible');
  });
});

describe('el borrador', () => {
  it('cada quien ve el suyo, se descarta, y guardar el día lo borra', async () => {
    const cuadrillaId = await nueva();
    const base = { cuadrillaId, localidadId: de.escenario.localidadId, fecha: '2026-03-03' };
    const contenido = {
      personas: [{ ref: 'a', personaNueva: { nombres: 'Juan' }, situacion: 'presente' }],
      tarjetas: [],
    };
    const poner = () => caporal.put(`${dias.RUTA_DE_DIAS}/borrador`, { ...base, contenido });
    const conDpi = { ...contenido, personas: [{ ...contenido.personas[0], personaNueva: personaNueva() }] };

    expect((await caporal.put(`${dias.RUTA_DE_DIAS}/borrador`, { ...base, contenido: conDpi })).estado).toBe(400);
    expect((await poner()).estado).toBe(200);
    expect((await poner()).estado).toBe(200);
    expect((await pantalla(caporal, cuadrillaId, base.fecha)).borrador.contenido.personas).toHaveLength(1);
    expect((await pantalla(de.cuenta.propietario, cuadrillaId, base.fecha)).borrador).toBeNull();
    expect((await caporal.delete(`${dias.RUTA_DE_DIAS}/borrador?${consulta(cuadrillaId, base.fecha)}`)).estado).toBe(
      204,
    );
    expect((await pantalla(caporal, cuadrillaId, base.fecha)).borrador).toBeNull();

    await poner();
    const cuerpo = dia({ cuadrillaId, fecha: base.fecha, personas: [dias.presente(de.gente[4]!)] });
    expect((await guardar(cuerpo, caporal)).estado).toBe(201);
    const [quedan] = await comoPropietario<{ n: string }>(
      'select count(*) as n from planilla.borradores_del_dia where cuadrilla_id = $1',
      [cuadrillaId],
    );
    expect(Number(quedan!.n)).toBe(0);
  });
});

describe('alta desde el día', () => {
  it('da de alta a quien llegó sin ficha y le anota su día', async () => {
    const cuadrillaId = await nueva();
    const respuesta = await guardar(
      dia({
        cuadrillaId,
        fecha: '2026-03-04',
        personas: [persona('n1')],
        tarjetas: [dias.tarjeta(de.formas.porDia, ['n1'])],
      }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const filas = await comoPropietario<{ alta_en_el_dia: boolean; sin_cambios: boolean; clase: string }>(
      `select a.alta_en_el_dia, d.sin_cambios_de_asistencia as sin_cambios, n.clase
         from planilla.asistencias_del_dia a
         join planilla.dias_de_cuadrilla d on d.id = a.dia_id
         join planilla.novedades n on n.asistencia_del_dia_id = a.id
        where d.id = $1`,
      [respuesta.cuerpo.diaId],
    );
    expect(filas).toEqual([{ alta_en_el_dia: true, sin_cambios: false, clase: 'dias' }]);
  });

  it('sin permiso de registrar trabajadores no se da de alta ni se busca, y no queda nada', async () => {
    const cuadrillaId = await nueva();
    const cuerpo = dia({ cuadrillaId, fecha: '2026-03-04', personas: [persona('n1')] });

    expect((await guardar(cuerpo, caporal)).estado).toBe(403);
    expect((await caporal.get(`${dias.RUTA_DE_DIAS}/personas-fuera?buscar=a&fecha=2026-03-04`)).estado).toBe(403);
    const quedan = await comoPropietario('select id from planilla.dias_de_cuadrilla where cuadrilla_id = $1', [
      cuadrillaId,
    ]);
    expect(quedan).toEqual([]);
  });

  it('las rutas de apoyo responden y avisan del parecido', async () => {
    const cuadrillaId = await nueva();
    const { propietario } = de.cuenta;
    const datos = await propietario.get(`${dias.RUTA_DE_DIAS}/datos-para-altas?${consulta(cuadrillaId, '2026-03-05')}`);
    const fuera = await propietario.get(`${dias.RUTA_DE_DIAS}/personas-fuera?buscar=zzz&fecha=2026-03-05`);
    const nuevaPersona = personaNueva();
    const posibles = await propietario.post(`${dias.RUTA_DE_DIAS}/posibles-duplicados`, {
      personas: [nuevaPersona],
    });

    expect(datos.estado, JSON.stringify(datos.cuerpo)).toBe(200);
    expect(datos.cuerpo).toMatchObject({ jornadasAnteriores: [], tipoDePago: 'jornal' });
    expect(fuera.cuerpo).toEqual([]);
    expect(posibles.cuerpo).toEqual({ posibles: [false] });
  });
});
