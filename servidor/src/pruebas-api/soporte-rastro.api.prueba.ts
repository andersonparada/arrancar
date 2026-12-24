/** SOP-1b: el rastro de soporte en la bitácora, las variables que piden motivo y la ficha anterior de una cuenta. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { esperarNoOpera, soporteEn } from './soporte/soporte-no-opera.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let cuentaBancariaId: string;

interface Anotada {
  id: string;
  accion: string;
  empresa_id: string | null;
  detalle: Record<string, unknown>;
}

/** Lo que la bitácora sumó desde que se pidió la marca. */
async function desde<T>(hacer: () => Promise<T>): Promise<Anotada[]> {
  const sql = `select id, accion, empresa_id, detalle from core.bitacora_superacceso order by creado_en, id`;
  const antes = new Set((await comoPropietario<Anotada>(sql, [])).map((fila) => fila.id));
  await hacer();
  return (await comoPropietario<Anotada>(sql, [])).filter((fila) => !antes.has(fila.id));
}

const banco = { nombre: 'Banco del rastro', observaciones: null, activo: true };
const datos = (numero: string, bancoId: string) => ({
  nombre: 'Cuenta del rastro',
  bancoId,
  numero,
  tipo: 'monetaria',
  observaciones: null,
  activo: true,
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Sop rastro',
    usuario: 'propietariosoprastro',
    modulos: ['bancos', 'terceros', 'planilla'],
  });
  const bancoId = (await cuenta.propietario.post('/api/bancos/bancos', banco)).cuerpo.id as string;
  const creada = await cuenta.propietario.post('/api/bancos/cuentas-bancarias', datos('111-1', bancoId));
  cuentaBancariaId = creada.cuerpo.id as string;
});

describe('el rastro de soporte', () => {
  it('anota el intento y luego su resultado, con ruta e ids y sin el cuerpo', async () => {
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    const anotadas = await desde(() => soporte.post('/api/bancos/bancos', { ...banco, nombre: 'Banco secreto' }));

    expect(anotadas.map((fila) => fila.accion)).toEqual(['escritura', 'escritura_resultado']);
    const [intento, resultado] = anotadas;
    expect(intento).toMatchObject({
      empresa_id: cuenta.empresaId,
      detalle: { metodo: 'POST', ruta: '/api/bancos/bancos', permisos: ['bancos.bancos.crear'] },
    });
    expect(resultado!.detalle).toMatchObject({ intento: intento!.id, estado: 201 });
    expect(JSON.stringify(anotadas)).not.toContain('Banco secreto');
  });

  it('un rechazo es una sola entrada, también en las rutas que soporte nunca usa', async () => {
    const soporte = await soporteEn(entorno, cuenta.empresaId);
    const ruta = `/api/bancos/cuentas-bancarias/${cuentaBancariaId}`;

    const { bancoId } = (await soporte.get(ruta)).cuerpo;
    const saldo = { cuentaBancariaId, tipo: 'credito', fecha: '2025-10-01', monto: '10.00' };
    const heredado = { ...saldo, referencia: null, observaciones: null };

    const editar = await desde(async () => esperarNoOpera(await soporte.put(ruta, datos('999-9', bancoId))));
    const nunca = await desde(async () => esperarNoOpera(await soporte.post('/api/bancos/saldos-iniciales', heredado)));

    expect(editar.map((fila) => fila.accion)).toEqual(['escritura_rechazada']);
    expect(editar[0]!.detalle).toMatchObject({ metodo: 'PUT', ids: { cuentaBancariaId } });
    expect(nunca.map((fila) => fila.accion)).toEqual(['escritura_rechazada']);
  });

  it('una lectura que soporte nunca hace también deja su rechazo', async () => {
    const soporte = await soporteEn(entorno, cuenta.empresaId);
    const pagoId = crypto.randomUUID();

    const anotadas = await desde(async () => {
      const respuesta = await soporte.get(`/api/planilla/pagos/${pagoId}/archivo-de-banca`);
      expect(respuesta.estado).toBe(403);
    });

    expect(anotadas.map((fila) => fila.accion)).toEqual(['escritura_rechazada']);
    expect(anotadas[0]!.detalle).toMatchObject({ metodo: 'GET', ids: { pagoId } });
  });

  it('cubre las rutas solo de soporte y no anota lo que hace la empresa', async () => {
    const modulo = `/api/plataforma/cuentas/${cuenta.cuentaId}/modulos/terceros`;

    const deSoporte = await desde(() => entorno.soporte.put(modulo));
    const deLaEmpresa = await desde(() => cuenta.propietario.post('/api/bancos/bancos', { ...banco, nombre: 'Otro' }));

    expect(deSoporte.map((fila) => fila.accion)).toEqual(['escritura', 'escritura_resultado']);
    expect(deLaEmpresa).toEqual([]);
  });

  it('la pantalla filtra por tipo, para que las operaciones no tapen las entradas', async () => {
    await soporteEn(entorno, cuenta.empresaId);
    const accionesDe = async (tipo: string) => {
      const { cuerpo } = await entorno.soporte.get(`/api/plataforma/bitacora?tipo=${tipo}`);
      return [...new Set((cuerpo as { accion: string }[]).map((entrada) => entrada.accion))].sort();
    };

    expect(await accionesDe('entradas')).toEqual(['entrada_empresa']);
    expect(await accionesDe('rechazos')).toEqual(['escritura_rechazada']);
    expect(await accionesDe('escrituras')).toEqual(['escritura', 'escritura_resultado']);
    await comoPropietario(
      `insert into core.bitacora_superacceso (usuario_id, accion)
       select id, 'correo.servidor.probar' from core.usuarios where es_superacceso`,
      [],
    );
    expect(await accionesDe('otras')).toEqual(['correo.servidor.probar']);
  });

  it('borrar al usuario de soporte no se lleva su rastro: la base lo impide', async () => {
    await expect(comoPropietario('delete from core.usuarios where es_superacceso', [])).rejects.toMatchObject({
      code: '23503',
    });
  });
});

describe('lo que SOP-1b audita', () => {
  it('cambiar el número de una cuenta guarda la ficha anterior en una sola entrada', async () => {
    const ruta = `/api/bancos/cuentas-bancarias/${cuentaBancariaId}`;
    const { bancoId } = (await cuenta.propietario.get(ruta)).cuerpo;

    const cambio = await cuenta.propietario.put(ruta, datos('222-2', bancoId));

    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
    const entradas = await comoPropietario<{ accion: string; anterior: { numero: string } }>(
      `select accion, anterior from core.auditoria where registro_id = $1`,
      [cuentaBancariaId],
    );
    expect(entradas).toMatchObject([{ accion: 'corregir', anterior: { numero: '111-1' } }]);
  });

  it('las configuraciones que ahora piden motivo se conservan mientras exista la empresa', async () => {
    const recursos = [
      'activos-fijos.configuracion',
      'cuentas-por-liquidar.configuracion',
      'cuentas-por-pagar.configuracion',
    ];

    const filas = await comoPropietario<{ recurso: string }>(
      `select recurso from core.recursos_de_auditoria_permanente where recurso = any($1) order by recurso`,
      [recursos],
    );

    expect(filas.map((fila) => fila.recurso)).toEqual(recursos);
  });
});
