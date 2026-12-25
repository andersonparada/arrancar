/** CXC-TOPE: soporte y los topes, el límite de intentos y dos cambios a la vez. */
import { beforeAll, describe, expect, it } from 'vitest';
import { conCandado, esperarBloqueadas } from './soporte/carrera-del-alta.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { auditoriaDe } from './soporte/cuentas-por-cobrar-funciones.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { soporteEn } from './soporte/soporte-no-opera.js';

const RUTA = '/api/cuentas-por-cobrar/controles';
const REPORTE = '/api/cuentas-por-cobrar/reportes/cobrado-sin-caja-ni-banco?desde=2026-01-01&hasta=2026-01-31';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

const alta = (nombre: string, usuario: string) =>
  darDeAltaCuenta(entorno, { nombre, usuario, modulos: ['terceros', 'cuentas-por-cobrar'] });
const actuales = async () => (await cuenta.propietario.get(RUTA)).cuerpo;
const cambio = async (cambios: Record<string, unknown>) => ({
  ...(await actuales()),
  motivo: 'Lo acordó el dueño',
  ...cambios,
});

describe('soporte', () => {
  beforeAll(async () => {
    cuenta = await alta('Topes de soporte', 'propietariosoportetopes');
  });

  it('su cambio por la ruta general sale en el reporte como «sin segunda persona»', async () => {
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    const puesto = await soporte.put('/api/configuracion/cuentas-por-cobrar.cobros.tope_directo', {
      ...{ nivel: 'empresa', valor: 75, motivo: 'Lo pidió el dueño por teléfono' },
    });

    expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBeLessThan(300);
    const { topeDirecto } = (await cuenta.propietario.get(REPORTE)).cuerpo;
    expect(topeDirecto).toMatchObject({
      monto: '75.00',
      ultimoCambio: { a: '75.00', motivo: 'Lo pidió el dueño por teléfono', autoaprobado: false, autorizadoPor: null },
    });
  });

  it('no se autoaprueba al subir un tope aunque nadie en la empresa tenga el permiso', async () => {
    const pedido = await cambio({ topeDeCobroDirecto: '900.00' });
    // Se le quitan los roles al propietario: en la empresa nadie puede configurar los controles.
    await comoPropietario(
      'delete from core.usuario_roles where usuario_id in (select usuario_id from core.empresa_usuarios where empresa_id = $1)',
      [cuenta.empresaId],
    );
    const soporte = await soporteEn(entorno, cuenta.empresaId);

    const respuesta = await soporte.put(RUTA, pedido);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('autorizacion_requerida');
    expect((await soporte.get(RUTA)).cuerpo.topeDeCobroDirecto).toBe('75.00');
  });
});

describe('límite y candado', () => {
  beforeAll(async () => {
    cuenta = await alta('Topes a la vez', 'propietarioalavez');
  });

  it('dos cambios a la vez esperan su turno: el segundo parte de lo que dejó el primero', async () => {
    const [primero, segundo] = [
      await cambio({ topeDeCobroDirecto: '100.00' }),
      await cambio({ topeDeCobroDirecto: '200.00' }),
    ];
    const candado = `select pg_advisory_xact_lock(hashtextextended('cuentas-por-cobrar.funciones:${cuenta.empresaId}', 0))`;

    const respuestas = await conCandado(candado, async (soltar) => {
      const enCurso = Promise.all([cuenta.propietario.put(RUTA, primero), cuenta.propietario.put(RUTA, segundo)]);
      await esperarBloqueadas(2);
      await soltar();
      return enCurso;
    });

    expect(respuestas.map(({ estado }) => estado)).toEqual([200, 200]);
    const rastro = (await auditoriaDe('cuentas-por-cobrar.controles', cuenta.empresaId))
      .map(({ anterior }: any) => [anterior.antes.topeDeCobroDirecto, anterior.despues.topeDeCobroDirecto])
      .sort();
    const [inicial, encadenado] = rastro[0]![0] === '0.00' ? rastro : [rastro[1]!, rastro[0]!];
    expect(inicial![0]).toBe('0.00');
    expect(encadenado![0]).toBe(inicial![1]);
  });

  it('la undécima solicitud con contraseña en un minuto recibe 429; sin ella se sigue guardando', async () => {
    const conPersona = await cambio({ segundaPersona: { usuario: 'quiensea', contrasena: 'cualquiera' } });
    const estados: number[] = [];
    for (let intento = 0; intento < 11; intento++) {
      estados.push((await cuenta.propietario.put(RUTA, conPersona)).estado);
    }

    expect(estados).toEqual([...Array<number>(10).fill(200), 429]);
    expect((await cuenta.propietario.put(RUTA, await cambio({}))).estado).toBe(200);
  });
});
