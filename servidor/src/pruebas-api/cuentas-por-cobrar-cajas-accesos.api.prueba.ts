import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/cajas';
const ACCESOS = `${RUTA}/accesos`;
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let asignador: ClienteApi;
let trabajador: ClienteApi;
let idDelAsignador: string;
let idDelTrabajador: string;
let idAjeno: string;
const ids: string[] = [];

const idDe = async (cliente: ClienteApi) => (await cliente.get('/api/sesion')).cuerpo.usuario.id as string;
const caja = (n: number) => ({ nombre: `Caja de accesos ${n}`, localidadId: null, bodegaId: null, activa: true });

const rastro = (accion: string, cajaId: string, usuarioId: string) =>
  comoPropietario<{ anterior: { usuarioId: string; aSiMismo: boolean; nombre: string } }>(
    `select anterior from core.auditoria
      where recurso = 'cuentas-por-cobrar.accesos-a-cajas' and accion = $1 and registro_id = $2
        and anterior->>'usuarioId' = $3`,
    [accion, cajaId, usuarioId],
  );

beforeAll(async () => {
  const modulos = ['terceros', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Accesos cajas',
    usuario: 'propietarioaccesoscajas',
    modulos,
  });
  otraCuenta = await darDeAltaCuenta(entorno, {
    conCaja: true,
    nombre: 'Accesos cajas ajena',
    usuario: 'propietarioaccesoscajasaj',
    modulos,
  });
  for (const n of [1, 2, 3]) ids.push((await cuenta.propietario.post(RUTA, caja(n))).cuerpo.id);
  asignador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Asigna',
    apellidos: 'Cajas',
    permisos: ['cuentas-por-cobrar.cajas.ver', 'cuentas-por-cobrar.cajas.asignar'],
  });
  trabajador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Trabaja',
    apellidos: 'Cajas',
    permisos: ['cuentas-por-cobrar.cajas.ver'],
  });
  [idDelAsignador, idDelTrabajador, idAjeno] = await Promise.all([
    idDe(asignador),
    idDe(trabajador),
    idDe(otraCuenta.propietario),
  ]);
});

describe('ventana de accesos a cajas', () => {
  it('sin el permiso de asignar todas las rutas responden 403', async () => {
    const respuestas = await Promise.all([
      trabajador.get(`${ACCESOS}/cajas`),
      trabajador.get(`${ACCESOS}/usuarios`),
      trabajador.get(`${ACCESOS}/${idDelAsignador}`),
      trabajador.put(`${ACCESOS}/${idDelTrabajador}`, { cajaIds: [ids[0]] }),
      trabajador.get(`${RUTA}/${ids[0]}/usuarios`),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
  });

  it('con el permiso ve todas las cajas y los usuarios, aunque no tenga acceso a ninguna', async () => {
    const cajas = (await asignador.get(`${ACCESOS}/cajas`)).cuerpo as Array<{ id: string; clase: string }>;
    const usuarios = (await asignador.get(`${ACCESOS}/usuarios`)).cuerpo as Array<{
      usuarioId: string;
      veTodas: boolean;
    }>;

    expect(ids.every((id) => cajas.some((c) => c.id === id))).toBe(true);
    expect(cajas.some((c) => c.clase === 'directa')).toBe(true);
    expect(usuarios.find((u) => u.usuarioId === idDelTrabajador)?.veTodas).toBe(false);
    expect(usuarios.some((u) => u.usuarioId === idAjeno)).toBe(false);
  });

  it('fuera de la ventana sigue viendo solo lo suyo (la directa)', async () => {
    const propias = (await asignador.get(RUTA)).cuerpo as Array<{ clase: string }>;

    expect(propias.map((c) => c.clase)).toEqual(['directa']);
    expect((await asignador.get(`${RUTA}/${ids[0]}`)).estado).toBe(404);
    expect((await asignador.get(`${RUTA}/${ids[0]}/usuarios`)).estado).toBe(404);
  });

  it('asigna y quita accesos, con auditoría por cada cambio', async () => {
    await asignador.put(`${ACCESOS}/${idDelTrabajador}`, { cajaIds: [ids[0], ids[1]] });
    const cambiado = await asignador.put(`${ACCESOS}/${idDelTrabajador}`, { cajaIds: [ids[1], ids[2]] });

    expect(cambiado.estado).toBe(200);
    expect((await asignador.get(`${ACCESOS}/${idDelTrabajador}`)).cuerpo.sort()).toEqual([ids[1], ids[2]].sort());
    const propias = ((await trabajador.get(RUTA)).cuerpo as Array<{ id: string }>).map((c) => c.id);
    expect(propias).toEqual(expect.arrayContaining([ids[1], ids[2]]));
    expect(propias).not.toContain(ids[0]);
    expect(await rastro('asignar', ids[0]!, idDelTrabajador)).toHaveLength(1);
    expect((await rastro('quitar', ids[0]!, idDelTrabajador))[0]?.anterior).toMatchObject({
      nombre: 'Caja de accesos 1',
      aSiMismo: false,
    });
  });

  it('la ficha lista los usuarios con acceso a una caja que se ve', async () => {
    const usuarios = await cuenta.propietario.get(`${RUTA}/${ids[1]}/usuarios`);

    expect(usuarios.cuerpo).toEqual(expect.arrayContaining([expect.objectContaining({ usuarioId: idDelTrabajador })]));
  });

  it('también se asigna la caja directa, con su rastro', async () => {
    const directa = ((await asignador.get(`${ACCESOS}/cajas`)).cuerpo as Array<{ id: string; clase: string }>).find(
      (c) => c.clase === 'directa',
    )!;

    await asignador.put(`${ACCESOS}/${idDelTrabajador}`, { cajaIds: [ids[1], directa.id] });

    expect(await rastro('asignar', directa.id, idDelTrabajador)).toHaveLength(1);
  });

  it('puede asignarse a sí mismo y queda marcado en la auditoría', async () => {
    const respuesta = await asignador.put(`${ACCESOS}/${idDelAsignador}`, { cajaIds: [ids[2]] });

    expect(respuesta.estado).toBe(200);
    expect(await rastro('asignar', ids[2]!, idDelAsignador)).toEqual([
      { anterior: expect.objectContaining({ aSiMismo: true }) },
    ]);
  });

  it('rechaza con 404 un usuario ajeno o una caja inexistente o de otra empresa, sin escribir', async () => {
    const ajena = (await otraCuenta.propietario.post(RUTA, caja(9))).cuerpo.id;
    const antes = (await asignador.get(`${ACCESOS}/${idDelTrabajador}`)).cuerpo;

    const ajeno = await asignador.put(`${ACCESOS}/${idAjeno}`, { cajaIds: [ids[0]] });
    const inexistente = await asignador.put(`${ACCESOS}/${idDelTrabajador}`, {
      cajaIds: [ids[1], '00000000-0000-4000-8000-000000000000'],
    });
    const deOtraEmpresa = await asignador.put(`${ACCESOS}/${idDelTrabajador}`, { cajaIds: [ajena] });

    expect([ajeno.estado, inexistente.estado, deOtraEmpresa.estado]).toEqual([404, 404, 404]);
    expect((await asignador.get(`${ACCESOS}/${idDelTrabajador}`)).cuerpo).toEqual(antes);
  });
});
