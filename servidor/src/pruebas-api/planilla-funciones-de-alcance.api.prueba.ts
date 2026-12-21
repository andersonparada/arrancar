import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  altaDeTrabajador,
  nuevaPersona,
  prepararEscenario,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

const RUTA = '/api/planilla/trabajadores';
const entorno = usarEntornoApi();
let propia: CuentaDePrueba;
let ajena: CuentaDePrueba;
let escenario: EscenarioDeTrabajadores;
let trabajadorId: string;
const sesion = (cuenta: CuentaDePrueba) => ({ cuentaId: cuenta.cuentaId, empresaId: cuenta.empresaId });
const persona = {
  nombres: 'Zacarias Ximenez',
  apellidos: 'Quiñonez Yat',
  sexo: 'F',
  departamento: '01',
  municipio: '01',
};

const duplicados = async (cuenta: CuentaDePrueba) =>
  (
    await comoAplicacion<{ r: boolean[] }>(sesion(cuenta), {
      sql: 'select planilla.posibles_duplicados($1::jsonb) as r',
      parametros: [JSON.stringify([persona])],
    })
  )[0]!.r;

const conTrabajadorActivo = async (cuenta: CuentaDePrueba, terceroId: string) =>
  (
    await comoAplicacion<{ r: boolean }>(sesion(cuenta), {
      sql: 'select planilla.tercero_con_trabajador_activo($1::uuid) as r',
      parametros: [terceroId],
    })
  )[0]!.r;

const otraLocalidad = async (cuenta: CuentaDePrueba, grupo: string, localidad: string) =>
  (
    await comoAplicacion<{ r: boolean }>(sesion(cuenta), {
      sql: 'select planilla.grupo_con_condiciones_de_otra_localidad($1::uuid, $2::uuid) as r',
      parametros: [grupo, localidad],
    })
  )[0]!.r;

beforeAll(async () => {
  propia = await darDeAltaCuenta(entorno, {
    nombre: 'Funciones propia',
    usuario: 'propietariofuncionespropia',
    modulos: ['terceros', 'planilla'],
  });
  ajena = await darDeAltaCuenta(entorno, {
    nombre: 'Funciones ajena',
    usuario: 'propietariofuncionesajena',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararEscenario(propia);
  const terceroId = await nuevaPersona(propia, { nombres: persona.nombres, apellidos: persona.apellidos });
  const alta = await propia.propietario.post(
    RUTA,
    altaDeTrabajador({ ...escenario, terceroId }, { trabajador: { sexo: 'F' } }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  trabajadorId = alta.cuerpo.trabajador.id;
  escenario = { ...escenario, terceroId };
});

describe('ninguna función security definer de Planilla está abierta a public', () => {
  it.each([
    'planilla.posibles_duplicados(jsonb)',
    'planilla.tercero_con_trabajador_activo(uuid)',
    'planilla.grupo_con_condiciones_de_otra_localidad(uuid, uuid)',
    'planilla.cadena_para_finiquito(uuid[])',
    'planilla.saldos_para_finiquito(uuid[])',
    'planilla.recibos_por_pagar_de_la_planilla(uuid)',
    'planilla.trabajadores_con_cuenta_repetida(uuid[])',
    'planilla.recibos_de_los_pagos(uuid[])',
    'planilla.entregas_pendientes_del_retiro(uuid)',
    'planilla.contar_saldos_iniciales_desde(date)',
    'planilla.contar_saldos_y_faltantes(date)',
    'planilla.reubicar_saldos_iniciales(date)',
    'planilla.coherencia_de_saldos_iniciales(date, numeric)',
    'planilla.totales_de_provisiones_iniciales()',
  ])('%s solo la ejecuta la aplicación', async (funcion) => {
    const [permisos] = await comoPropietario<{ publico: boolean; aplicacion: boolean }>(
      `select has_function_privilege('public', '${funcion}', 'execute') as publico,
              has_function_privilege('arrancar_app', '${funcion}', 'execute') as aplicacion`,
      [],
    );

    expect(permisos).toEqual({ publico: false, aplicacion: true });
  });
});

describe('planilla.posibles_duplicados', () => {
  it('detecta al trabajador de la empresa, pero no el de otra empresa ni el de otra cuenta', async () => {
    expect(await duplicados(propia)).toEqual([true]);
    expect(await duplicados(ajena)).toEqual([false]);
    const cruzada = { cuentaId: ajena.cuentaId, empresaId: propia.empresaId };
    const respuesta = await comoAplicacion<{ r: boolean[] }>(cruzada, {
      sql: 'select planilla.posibles_duplicados($1::jsonb) as r',
      parametros: [JSON.stringify([persona])],
    });
    expect(respuesta[0]!.r).toEqual([true]);
  });

  it('detecta también a los de localidades fuera del alcance de quien consulta', async () => {
    const limitado = await crearUsuarioConPermisos(entorno, propia, {
      nombres: 'Sin',
      apellidos: 'Localidades',
      permisos: [
        'planilla.trabajadores.ver',
        'planilla.trabajadores.crear',
        'planilla.grupos-de-pago.ver-todos',
        'planilla.puestos.ver',
        'empresas.localidades.ver',
      ],
    });
    const suya = await prepararEscenario(propia);
    const usuarioId = (await limitado.get('/api/sesion')).cuerpo.usuario.id as string;
    await propia.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, {
      localidadIds: [suya.localidadId],
    });
    const visibles = ((await limitado.get(RUTA)).cuerpo as Array<{ id: string }>).map((t) => t.id);

    const aviso = await limitado.post(`${RUTA}/alta-rapida`, {
      claveDeIdempotencia: randomUUID(),
      localidadId: suya.localidadId,
      puestoId: suya.puestoId,
      grupoDePagoId: suya.grupoDePagoId,
      fechaDeInicio: '2026-03-02',
      fechaDeFinEstimada: '2026-06-30',
      descripcionDelHecho: 'Fin de la cosecha de tabaco 2026',
      personas: [
        {
          nombres: persona.nombres,
          apellidos: persona.apellidos,
          dpi: null,
          nit: null,
          sexo: 'F',
          vecindadDepartamentoCodigo: '01',
          vecindadMunicipioCodigo: '01',
          fechaDeNacimiento: null,
          declaraMayoriaDeEdad: true,
        },
      ],
    });

    expect(visibles).not.toContain(trabajadorId);
    expect(aviso.estado, JSON.stringify(aviso.cuerpo)).toBe(201);
    expect(aviso.cuerpo[0].posibleDuplicado).toBe(true);
  });
});

describe('planilla.tercero_con_trabajador_activo', () => {
  it('responde por la cuenta de la sesión y solo si el trabajador está activo', async () => {
    expect(await conTrabajadorActivo(propia, escenario.terceroId)).toBe(true);
    expect(await conTrabajadorActivo(ajena, escenario.terceroId)).toBe(false);

    await propia.propietario.post(`${RUTA}/${trabajadorId}/terminar`, {
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
      fechaDeFin: '2026-04-30',
      causaDeFin: 'renuncia',
      constaPorEscrito: true,
    });

    expect(await conTrabajadorActivo(propia, escenario.terceroId)).toBe(false);
  });
});

describe('planilla.grupo_con_condiciones_de_otra_localidad', () => {
  it('compara con las condiciones de la empresa de la sesión y no con las de otra', async () => {
    const otra = (await prepararEscenario(propia)).localidadId;

    expect(await otraLocalidad(propia, escenario.grupoDePagoId, escenario.localidadId)).toBe(false);
    expect(await otraLocalidad(propia, escenario.grupoDePagoId, otra)).toBe(true);
    expect(await otraLocalidad(ajena, escenario.grupoDePagoId, otra)).toBe(false);
  });
});

describe('planilla.saldos_para_finiquito', () => {
  const saldos = (cuenta: CuentaDePrueba) =>
    comoAplicacion<{ saldos: string }>(sesion(cuenta), {
      sql: 'select count(*)::text as saldos from planilla.saldos_para_finiquito(array[$1::uuid])',
      parametros: [trabajadorId],
    });

  it('no trae nada de otra empresa ni de una persona sin saldo inicial', async () => {
    expect(await saldos(propia)).toEqual([{ saldos: '0' }]);
    expect(await saldos(ajena)).toEqual([{ saldos: '0' }]);
  });
});

describe('planilla.cadena_para_finiquito', () => {
  const cadena = (cuenta: CuentaDePrueba, sql: string) =>
    comoAplicacion<{ relaciones: string; condiciones: string }>(sesion(cuenta), {
      sql,
      parametros: [trabajadorId],
    });

  it('trae las relaciones y las condiciones de la persona aunque quien consulta no vea su localidad ni su grupo', async () => {
    const [sinAlcance] = await cadena(
      propia,
      'select count(*)::text as relaciones, 0::text as condiciones from planilla.relaciones_laborales where trabajador_id = $1::uuid',
    );
    const [completa] = await cadena(
      propia,
      `select count(distinct relacion_id)::text as relaciones, count(vigente_desde)::text as condiciones
         from planilla.cadena_para_finiquito(array[$1::uuid])`,
    );

    expect(sinAlcance!.relaciones).toBe('0');
    expect(completa).toEqual({ relaciones: '1', condiciones: '1' });
  });

  it('no trae nada de otra empresa', async () => {
    const [filas] = await cadena(
      ajena,
      `select count(*)::text as relaciones, 0::text as condiciones from planilla.cadena_para_finiquito(array[$1::uuid])`,
    );

    expect(filas!.relaciones).toBe('0');
  });
});
