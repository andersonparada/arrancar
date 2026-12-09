import { beforeAll, describe, expect, it } from 'vitest';
import { enTransaccionQueSeDeshace, rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let trabajadorId: string;
let relacionId: string;

beforeAll(async () => {
  const modulos = ['terceros', 'planilla'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Seguridad PL3', usuario: 'propietarioseguridadpltres', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Seguridad PL3 ajena',
    usuario: 'propietarioseguridadpltresb',
    modulos,
  });
  escenario = await prepararEscenario(cuenta);
  const ficha = (await cuenta.propietario.post('/api/planilla/trabajadores', altaDeTrabajador(escenario))).cuerpo;
  trabajadorId = ficha.trabajador.id;
  relacionId = ficha.relaciones[0].id;
});

describe('privilegios por columna de planilla.trabajadores', () => {
  it('la aplicación no reescribe la declaración de mayoría de edad, la cuenta ni la persona', async () => {
    for (const columna of [
      'mayoria_declarada_por = null',
      'mayoria_declarada_en = null',
      'cuenta_id = cuenta_id',
      'tercero_id = tercero_id',
    ]) {
      const rechazo = await rechazoDe({ cuentaId: cuenta.cuentaId }, `update planilla.trabajadores set ${columna}`);

      expect(rechazo?.codigo, columna).toBe('42501');
    }
  });

  it('sí cambia lo que se corrige por el caso de uso', async () => {
    const rechazo = await rechazoDe(
      { cuentaId: cuenta.cuentaId },
      `update planilla.trabajadores set hijos = 2 where id = '${trabajadorId}'`,
    );

    expect(rechazo).toBeNull();
  });
});

describe('restricciones de la base', () => {
  it('las relaciones de una persona no se traslapan', async () => {
    const rechazo = await rechazoDe(
      {},
      `insert into planilla.relaciones_laborales (empresa_id, trabajador_id, fecha_de_inicio, tipo_de_contrato, localidad_id, grupo_de_pago_id)
       select empresa_id, trabajador_id, fecha_de_inicio + 1, 'indefinido', localidad_id, grupo_de_pago_id
         from planilla.relaciones_laborales where id = '${relacionId}'`,
      { comoDueno: true },
    );

    expect(rechazo?.restriccion).toBe('relaciones_laborales_sin_traslape');
  });

  it('las condiciones de una relación no se traslapan', async () => {
    const rechazo = await rechazoDe(
      {},
      `insert into planilla.condiciones (empresa_id, relacion_id, vigente_desde, grupo_de_pago_id, localidad_id, puesto_id,
          nombre_del_puesto, actividad, jornada, tipo_de_pago, clase_de_trabajo, salario_base, unidad_del_salario, destino_del_costo)
       select empresa_id, relacion_id, vigente_desde + 1, grupo_de_pago_id, localidad_id, puesto_id,
          nombre_del_puesto, actividad, jornada, tipo_de_pago, clase_de_trabajo, salario_base, unidad_del_salario, destino_del_costo
         from planilla.condiciones where relacion_id = '${relacionId}'`,
      { comoDueno: true },
    );

    expect(rechazo?.restriccion).toBe('condiciones_sin_traslape');
  });

  it('la persona de otra cuenta no puede ser trabajadora (llave compuesta con la cuenta)', async () => {
    const ajena = await nuevaPersona(otraCuenta);
    const rechazo = await rechazoDe(
      {},
      `update planilla.trabajadores set tercero_id = '${ajena}' where id = '${trabajadorId}'`,
      { comoDueno: true },
    );

    expect(rechazo?.restriccion).toBe('trabajadores_tercero_fk');
  });
});

describe('funciones de planilla (security definer)', () => {
  it('tercero_con_trabajador_activo responde solo por la cuenta de la transacción', async () => {
    const respuesta = (cuentaId: string) =>
      enTransaccionQueSeDeshace({ cuentaId }, async (conexion) => {
        const resultado = await conexion.query<{ r: boolean }>(
          'select planilla.tercero_con_trabajador_activo($1) as r',
          [escenario.terceroId],
        );
        return resultado.rows[0]!.r;
      });

    expect(await respuesta(cuenta.cuentaId)).toBe(true);
    expect(await respuesta(otraCuenta.cuentaId)).toBe(false);
  });

  it('posibles_duplicados mira solo la empresa de la transacción y no pasa de 200', async () => {
    const [tercero] = await comoPropietario<{ nombres: string; apellidos: string }>(
      'select nombres, apellidos from terceros.terceros where id = $1',
      [escenario.terceroId],
    );
    const pregunta = (empresaId: string, cantidad = 1) =>
      enTransaccionQueSeDeshace({ cuentaId: cuenta.cuentaId }, async (conexion) => {
        await conexion.query(`select set_config('app.empresa_id', $1, true)`, [empresaId]);
        const personas = Array.from({ length: cantidad }, () => ({
          ...tercero,
          sexo: 'M',
          departamento: '01',
          municipio: '01',
        }));
        return (
          await conexion.query<{ r: boolean[] }>('select planilla.posibles_duplicados($1::jsonb) as r', [
            JSON.stringify(personas),
          ])
        ).rows[0]!.r;
      });

    expect(await pregunta(cuenta.empresaId)).toEqual([true]);
    expect(await pregunta(otraCuenta.empresaId)).toEqual([false]);
    await expect(pregunta(cuenta.empresaId, 201)).rejects.toThrow(/hasta 200/);
  });

  it('las funciones no se pueden ejecutar sin pasar por la aplicación', async () => {
    const rechazo = await rechazoDe({}, `select planilla.posibles_duplicados('[]'::jsonb)`, { comoDueno: false });

    expect(rechazo).toBeNull();
    const publico = await comoPropietario<{ puede: boolean }>(
      `select has_function_privilege('public', 'planilla.posibles_duplicados(jsonb)', 'execute') as puede`,
      [],
    );
    expect(publico[0]!.puede).toBe(false);
  });
});
