import { beforeAll, describe, expect, it } from 'vitest';
import { configuracionDePlanilla } from '../modulos/planilla/configuracion.js';
import { PoliticasContablesEnConfiguracion } from '../modulos/planilla/infraestructura/politicas-contables-en-configuracion.js';
import { VigenciasDeProvisionesDrizzle } from '../modulos/planilla/infraestructura/persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { enTransaccionQueSeDeshace, rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { operadorDe, unidad } from './planilla-provisiones.soporte.js';

const CLAVE = 'planilla.contabilidad.registrar_provisiones';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Vigencia de provisiones',
    usuario: 'vigenciaprovisiones',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
});

const vigencias = () =>
  comoPropietario<{ variable: string; rige_desde: string; registrar: boolean; anterior: boolean }>(
    `select variable, to_char(rige_desde, 'YYYY-MM-DD') as rige_desde, registrar, anterior
       from planilla.vigencias_de_provisiones where empresa_id = $1 order by rige_desde, creado_en`,
    [cuenta.empresaId],
  );

describe('registrar_provisiones rige desde el día 1 del mes siguiente', () => {
  it('apagarlo guarda la vigencia y la política lo lee según la fecha del devengo', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: false });

    const [cambio] = await vigencias();
    expect(cambio).toMatchObject({ registrar: false, anterior: true });
    expect(cambio!.rige_desde.endsWith('-01')).toBe(true);
    const operador = await operadorDe(cuenta);
    const politicas = new PoliticasContablesEnConfiguracion(new VigenciasDeProvisionesDrizzle());
    const antes = await unidad.ejecutar(operador, () => politicas.leer(operador, '2020-01-31'));
    const despues = await unidad.ejecutar(operador, () => politicas.leer(operador, '2999-01-01'));
    expect([antes.registrarProvisiones, despues.registrarProvisiones]).toEqual([true, false]);
  });

  it('restablecerlo guarda el cambio de vuelta y repetir el mismo valor no deja otra vigencia', async () => {
    const antes = (await vigencias()).length;
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: false });
    expect((await vigencias()).length).toBe(antes);

    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: CLAVE, valor: null });

    expect(await vigencias()).toHaveLength(antes + 1);
    expect((await vigencias()).at(-1)).toMatchObject({ registrar: true, anterior: false });
  });
});

describe('el valor efectivo de antes y de después, también con el predeterminado', () => {
  const SEPARAR = 'planilla.contabilidad.separar_no_deducibles';

  it('la política contable solo se cambia en la empresa: la instalación no la ofrece', async () => {
    const definicion = configuracionDePlanilla.find(({ clave }) => clave === CLAVE);

    expect(definicion?.niveles).toEqual(['empresa']);
  });

  it('separar no deducibles guarda la fecha del cambio (hoy) con sus valores efectivos', async () => {
    const antes = (await vigencias()).filter(({ variable }) => variable === 'separar_no_deducibles').length;

    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARAR, valor: true });
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: SEPARAR, valor: null });

    const cambios = (await vigencias()).filter(({ variable }) => variable === 'separar_no_deducibles');
    expect(cambios.slice(antes)).toEqual([
      expect.objectContaining({ registrar: true, anterior: false }),
      expect.objectContaining({ registrar: false, anterior: true }),
    ]);
  });
});

describe('privilegios y RLS de las tablas de provisión (solo se agregan)', () => {
  const aplicacion = () => ({ usuarioId: undefined, cuentaId: cuenta.cuentaId });

  it('la aplicación no puede actualizar ni borrar movimientos ni vigencias', async () => {
    for (const tabla of ['movimientos_de_provision', 'vigencias_de_provisiones']) {
      const actualiza = await rechazoDe(aplicacion(), `update planilla.${tabla} set creado_en = now()`);
      const borra = await rechazoDe(aplicacion(), `delete from planilla.${tabla}`);
      expect([tabla, actualiza?.codigo, borra?.codigo]).toEqual([tabla, '42501', '42501']);
    }
  });

  it('sin la empresa activa no se ve ninguna fila de provisiones', async () => {
    await comoPropietario(
      `insert into planilla.vigencias_de_provisiones (empresa_id, rige_desde, registrar, anterior) values ($1, '2030-01-01', false, true)`,
      [cuenta.empresaId],
    );

    const filas = await enTransaccionQueSeDeshace(aplicacion(), (conexion) =>
      conexion.query('select * from planilla.vigencias_de_provisiones'),
    );

    expect(filas.rows).toHaveLength(0);
  });

  it('la función de saldos no se puede llamar sin empresa activa y no está abierta al público', async () => {
    const sinEmpresa = await enTransaccionQueSeDeshace(aplicacion(), (conexion) =>
      conexion.query(`select * from planilla.saldos_de_provision(array[]::uuid[], '2026-12-31')`),
    );
    const [privilegio] = await comoPropietario<{ publico: boolean }>(
      `select has_function_privilege('public', 'planilla.saldos_de_provision(uuid[], date, date, date, boolean, boolean)', 'execute') as publico`,
      [],
    );

    expect(sinEmpresa.rows).toHaveLength(0);
    expect(privilegio!.publico).toBe(false);
  });
});
