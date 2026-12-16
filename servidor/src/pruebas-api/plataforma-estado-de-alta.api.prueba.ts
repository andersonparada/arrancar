import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { bd } from '../modulos/core/base-datos/conexion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { enTransaccionQueSeDeshace, rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const TARIFA = 'cultivos.jornales.tarifa_diaria';
const CONTACTO = 'core.ayuda.contacto_de_soporte';
let conCultivos: CuentaDePrueba;
let sinModulos: CuentaDePrueba;
let soporteId: string;

const rutaDe = (cuentaId: string) => `/api/plataforma/cuentas/${cuentaId}/estado-de-alta`;

async function definir(
  nivel: 'empresa' | 'cuenta',
  cuenta: CuentaDePrueba,
  valores: { clave: string; valor: unknown },
) {
  const { clave, valor } = valores;
  await comoPropietario(
    `insert into core.configuraciones (nivel, cuenta_id, empresa_id, clave, valor) values ($1, $2, $3, $4, $5::jsonb)`,
    [nivel, cuenta.cuentaId, nivel === 'empresa' ? cuenta.empresaId : null, clave, JSON.stringify(valor)],
  );
}

beforeAll(async () => {
  conCultivos = await darDeAltaCuenta(entorno, {
    nombre: 'Alta con cultivos',
    usuario: 'altacult',
    modulos: ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'cultivos'],
  });
  sinModulos = await darDeAltaCuenta(entorno, { nombre: 'Alta sin módulos', usuario: 'altasin' });
  const [soporte] = await comoPropietario<{ id: string }>('select id from core.usuarios where es_superacceso', []);
  soporteId = soporte!.id;
});

afterEach(() => vi.restoreAllMocks());

describe('estado de alta de una cuenta: acceso', () => {
  it('un usuario normal, aunque tenga acceso total, recibe 403', async () => {
    expect((await conCultivos.propietario.get(rutaDe(conCultivos.cuentaId))).estado).toBe(403);
  });

  it('un cuentaId inválido da 400 y uno inexistente 404, sin texto de PostgreSQL ni rastro', async () => {
    const antes = await comoPropietario('select 1 from core.bitacora_superacceso where accion = $1', [
      'plataforma.cuentas.estado_de_alta',
    ]);
    const invalido = await entorno.soporte.get(rutaDe('no-es-uuid'));
    const inexistente = await entorno.soporte.get(rutaDe('99999999-9999-4999-8999-999999999999'));

    expect(invalido.estado).toBe(400);
    expect(inexistente.estado).toBe(404);
    expect(JSON.stringify([invalido.cuerpo, inexistente.cuerpo])).not.toMatch(/postgres|relation|select|42501/i);
    const despues = await comoPropietario('select 1 from core.bitacora_superacceso where accion = $1', [
      'plataforma.cuentas.estado_de_alta',
    ]);
    expect(despues.length).toBe(antes.length);
  });
});

describe('estado de alta de una cuenta: respuesta', () => {
  it('lleva no-store y la configuración requerida del módulo activo, sin valores', async () => {
    const respuesta = await entorno.soporte.get(rutaDe(conCultivos.cuentaId));

    expect(respuesta.estado).toBe(200);
    expect(respuesta.cabeceras['cache-control']).toBe('private, no-store');
    expect(respuesta.cuerpo.empresas).toEqual([
      { empresaId: conCultivos.empresaId, requeridas: [expect.objectContaining({ clave: TARIFA, definida: false })] },
    ]);
    expect(respuesta.cuerpo.contacto).toEqual({ propio: false, general: false });
  });

  it('con un módulo apagado sus claves no aparecen', async () => {
    const respuesta = await entorno.soporte.get(rutaDe(sinModulos.cuentaId));

    expect(respuesta.cuerpo.empresas).toEqual([{ empresaId: sinModulos.empresaId, requeridas: [] }]);
    expect(respuesta.cuerpo.modulos.find((m: { clave: string }) => m.clave === 'cultivos').activo).toBe(false);
  });

  it('marca como definida la clave de la empresa y no la de otra cuenta; nunca trae el valor', async () => {
    await definir('empresa', conCultivos, { clave: TARIFA, valor: 12345.67 });
    await definir('cuenta', conCultivos, { clave: CONTACTO, valor: 'secreto-de-contacto' });

    const respuesta = await entorno.soporte.get(rutaDe(conCultivos.cuentaId));
    const otra = await entorno.soporte.get(rutaDe(sinModulos.cuentaId));

    expect(respuesta.cuerpo.empresas[0].requeridas[0].definida).toBe(true);
    expect(respuesta.cuerpo.contacto.propio).toBe(true);
    expect(JSON.stringify(respuesta.cuerpo)).not.toMatch(/12345|secreto-de-contacto/);
    expect(otra.cuerpo.contacto.propio).toBe(false);
  });

  it('solo trae booleanos fuera de los textos declarados en el código', async () => {
    const { cuerpo } = await entorno.soporte.get(rutaDe(conCultivos.cuentaId));

    expect(cuerpo.modulos.every((m: { activo: unknown }) => typeof m.activo === 'boolean')).toBe(true);
    expect(cuerpo.instalacion.every((e: { lista: unknown }) => typeof e.lista === 'boolean')).toBe(true);
    expect(Object.keys(cuerpo).sort()).toEqual(['contacto', 'empresas', 'instalacion', 'modulos']);
  });

  it('las monedas son informativas: nunca cuentan como pendiente', async () => {
    const { cuerpo } = await entorno.soporte.get(rutaDe(sinModulos.cuentaId));
    const monedas = cuerpo.instalacion.find((e: { clave: string }) => e.clave === 'core.monedas_activas');

    expect(monedas).toMatchObject({ tipo: 'informativo', lista: true });
    expect(monedas.descripcion).toMatch(/^(Solo quetzales|Quetzales y \d+ monedas? extranjeras? activas?)$/);
  });

  it('las lecturas corren dentro de la transacción de soporte, nunca con la conexión suelta', async () => {
    const suelta = vi.spyOn(bd, 'select');
    const respuesta = await entorno.soporte.get(rutaDe(conCultivos.cuentaId));

    expect(respuesta.estado).toBe(200);
    // Solo quedan fuera de la transacción la sesión y la lectura de «guía activa», previas al caso de uso.
    const campos = suelta.mock.calls.map(([seleccion]) => Object.keys(seleccion ?? {}).sort());
    expect(campos).toEqual([
      ['empresaActivaId', 'expiraEn', 'sesionId', 'usuario'],
      ['clave', 'nivel', 'valor'],
    ]);
  });

  it('cada llamada deja una fila en la bitácora con el cuentaId', async () => {
    const antes = await filasDeBitacora(sinModulos.cuentaId);
    await entorno.soporte.get(rutaDe(sinModulos.cuentaId));
    const despues = await filasDeBitacora(sinModulos.cuentaId);

    expect(despues.length).toBe(antes.length + 1);
    expect(despues.at(-1)).toMatchObject({ usuario_id: soporteId, empresa_id: null });
  });
});

function filasDeBitacora(cuentaId: string) {
  return comoPropietario<{ usuario_id: string; empresa_id: string | null }>(
    `select usuario_id, empresa_id from core.bitacora_superacceso
      where accion = 'plataforma.cuentas.estado_de_alta' and detalle->>'cuentaId' = $1 order by creado_en`,
    [cuentaId],
  );
}

describe('core.estado_de_alta_de_la_cuenta', () => {
  const consulta = `select * from core.estado_de_alta_de_la_cuenta($1::uuid, array['${TARIFA}'])`;

  it('da 42501 sin superacceso en la transacción y con una conexión sin transacción', async () => {
    const sinUsuario = await rechazoDe({}, consulta, { parametros: [conCultivos.cuentaId] });
    const [propietario] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
      conCultivos.usuario,
    ]);
    const conUsuarioNormal = await rechazoDe({ usuarioId: propietario!.id }, consulta, {
      parametros: [conCultivos.cuentaId],
    });

    expect(sinUsuario?.codigo).toBe('42501');
    expect(conUsuarioNormal?.codigo).toBe('42501');
  });

  it('solo devuelve las empresas activas de la cuenta pedida', async () => {
    await definir('empresa', sinModulos, { clave: TARIFA, valor: 10 });
    const leer = (cuentaId: string) =>
      enTransaccionQueSeDeshace(
        { usuarioId: soporteId },
        async (conexion) => (await conexion.query(consulta, [cuentaId])).rows,
      );

    expect(await leer(sinModulos.cuentaId)).toEqual([
      { empresa_id: sinModulos.empresaId, clave: TARIFA, definida: true },
    ]);
    expect((await leer(conCultivos.cuentaId)).map((fila) => fila.empresa_id)).toEqual([conCultivos.empresaId]);
  });
});
