/**
 * CU-9d (b): la fecha de inicio de la empresa no deja costos antes de ella, y lo anulado de antes no cuenta en la apertura
 * ni en los reportes (`diseno-cultivos.md`, «CU-9d: diseño de datos», casos 16 a 25 y 38).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import {
  crearRubro,
  mediador,
  operadorDe,
  preguntarACultivos,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  aplicarInsumos,
  armarEscenarioDeCostos,
  cicloNuevo,
  CORTE_CON_COSTOS as CORTE,
  INICIO_CON_COSTOS as INICIO,
  type EscenarioDeCostos,
} from './soporte/escenario-de-costos-con-saldo.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { fijarFechaDeInicio } from './soporte/escenario-de-saldos-de-activos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const NUEVA = '2026-08-01';
const entorno = usarEntornoApi();
let s: EscenarioDeCostos;
let rubroId = '';
let tipoId = '';

const propietario = () => propietarioDe(s.e);
const cambiarFecha = (fecha: string) => fijarFechaDeInicio(s.e.siembras.cuenta, fecha);
const registrarLabor = (cicloId: string, fecha = INICIO) =>
  propietario().post('/api/cultivos/labores', { cicloId, fecha, tipoDeLaborId: tipoId, jornales: '8' });
const anularLabor = (laborId: string) =>
  propietario().post(`/api/cultivos/labores/${laborId}/anular`, { motivo: 'Fue en otra fecha' });

async function saldoAl(cicloId: string, fecha: string): Promise<number | undefined> {
  const respuesta = await preguntarACultivos(s.e.siembras, (operador) =>
    mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha, proposito: 'apertura' }),
  );
  const cultivo = (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.cultivoId as string;
  return respuesta?.lineas.find((l) => l.llave === cultivo)?.montoCentavos;
}

async function reporte(clave: string, desde: string, hasta: string) {
  const respuesta = await propietario().get(`/api/cultivos/reportes/${clave}?desde=${desde}&hasta=${hasta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.filas as Record<string, string>[];
}

beforeAll(async () => {
  s = await armarEscenarioDeCostos(entorno, 'fechaconcostos');
  rubroId = await crearRubro(s.e.siembras);
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: s.e.siembras.cuenta.empresaId });
  const tarifa = await entorno.soporte.put('/api/configuracion/cultivos.jornales.tarifa_diaria', {
    nivel: 'empresa',
    valor: 100,
  });
  expect(tarifa.estado).toBe(204);
  const tipo = await propietario().post('/api/cultivos/tipos-de-labor', {
    ...{ nombre: 'Chapeo', rubroId, aplicaInsumos: false, esCosecha: false, esTransformacion: false, activo: true },
  });
  tipoId = tipo.cuerpo.id as string;
});

describe('la fecha de inicio con costos de Cultivos', () => {
  it('se rechaza con una labor antes de la fecha nueva, y anulada se acepta sin contar en ningún corte', async () => {
    const cicloId = await cicloNuevo(s);
    const saldo = { fechaDeCorte: CORTE, renglones: [{ rubroId, monto: '25000.00' }] };
    expect((await propietario().post(rutaDeSaldo(cicloId), saldo)).estado).toBe(200);
    const labor = await registrarLabor(cicloId);
    expect(labor.estado, JSON.stringify(labor.cuerpo)).toBe(201);

    const rechazado = await cambiarFecha(NUEVA);
    await anularLabor(labor.cuerpo.id);
    const aceptado = await cambiarFecha(NUEVA);

    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'fecha_de_inicio_con_costos_de_cultivos',
      detalles: { cantidad: 1, primera: INICIO, porTipo: { labor: 1 } },
    });
    expect(aceptado.estado, JSON.stringify(aceptado.cuerpo)).toBe(200);
    expect(await saldoAl(cicloId, '2026-07-31')).toBe(2_500_000);
    const [enProceso] = await reporte('cultivos-en-proceso', '2026-07-01', '2026-07-31');
    expect(enProceso).toMatchObject({ costoAcumulado: '25000.00' });

    expect((await registrarLabor(cicloId, '2026-08-05')).estado).toBe(201);
    const [movimiento] = await reporte('movimiento-de-activos-biologicos', NUEVA, '2026-08-31');
    expect(movimiento).toMatchObject({ saldoInicial: '25000.00', cargos: '800.00', saldoFinal: '25800.00' });

    const corregido = await propietario().post(`${rutaDeSaldo(cicloId)}/corregir`, {
      ...{ fechaDeCorte: '2026-07-31', motivo: 'Lo de julio' },
      renglones: [{ rubroId, monto: '25800.00' }],
    });
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect(corregido.cuerpo.avisos).toEqual([]);
    expect(await saldoAl(cicloId, '2026-07-31')).toBe(2_580_000);
  });

  it('hacia atrás no deja costos antes: solo frena la regla de los cortes', async () => {
    const respuesta = await cambiarFecha(INICIO);

    expect(respuesta.cuerpo.error.codigo).toBe('fecha_de_inicio_con_saldos_de_cultivos');
  });

  it('el costo de una localidad que quien cambia no ve también la frena', async () => {
    const localidadId = await crearLocalidadDePrueba(propietario(), 'FECHA-2');
    const usuario = await crearUsuarioConPermisos(entorno, s.e.siembras.cuenta, {
      ...{ nombres: 'Una', apellidos: 'Localidad', permisos: ['cultivos.ciclos.ver'] },
    });
    const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [localidadId] });
    const operador = await operadorDe(s.e.siembras, usuario);

    const aviso = dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.avisar(operador, 'empresas.fecha_de_inicio_por_cambiar', {
        empresaId: s.e.siembras.cuenta.empresaId,
        fechaDeInicio: '2026-09-01',
      }),
    );

    await expect(aviso).rejects.toMatchObject({ codigo: 'fecha_de_inicio_con_costos_de_cultivos' });
  });

  it('registrar una labor y cambiar la fecha a la vez nunca deja las dos cosas', async () => {
    const cicloId = await cicloNuevo(s);
    for (let ronda = 0; ronda < 5; ronda += 1) {
      const [labor, fecha] = await Promise.all([registrarLabor(cicloId, '2026-09-10'), cambiarFecha('2026-10-01')]);

      expect([labor.estado, fecha.estado].filter((estado) => estado >= 500)).toEqual([]);
      expect(labor.estado === 201 && fecha.estado === 200).toBe(false);
      if (labor.estado === 201) await anularLabor(labor.cuerpo.id);
      if (fecha.estado === 200) expect((await cambiarFecha(NUEVA)).estado).toBe(200);
    }
  });

  it('con la cosecha o la aplicación vigentes la frena primero Inventarios', async () => {
    const cicloId = await cicloNuevo(s);
    await aplicarInsumos(s, cicloId, '2026-09-05');

    const respuesta = await cambiarFecha('2026-10-01');

    expect(respuesta.cuerpo.error.codigo).toBe('inventario_con_fecha_fuera_de_la_carga');
  });
});
