/**
 * CU-9d (b): la fecha de inicio de la empresa no deja costos antes de ella, y lo anulado de antes no cuenta en la apertura
 * ni en los reportes (`diseno-cultivos.md`, «CU-9d: diseño de datos», casos 16 a 25 y 38).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { propietarioDe } from './soporte/escenario-de-asignaciones.js';
import { crearRubro, mediador, operadorDe, rutaDeSaldo } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  aplicarInsumos,
  armarEscenarioDeCostos,
  cicloNuevo,
  CORTE_CON_COSTOS as CORTE,
  INICIO_CON_COSTOS as INICIO,
  type EscenarioDeCostos,
} from './soporte/escenario-de-costos-con-saldo.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  anular,
  cambiarFecha,
  prepararLabores,
  registrarLabor,
  saldoDeAperturaAl,
} from './soporte/escenario-de-fecha-de-inicio-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const NUEVA = '2026-08-01';
const entorno = usarEntornoApi();
let s: EscenarioDeCostos;
let rubroId = '';
let tipoId = '';

const propietario = () => propietarioDe(s.e);
const cambiar = (fecha: string) => cambiarFecha(s, fecha);
const labor = (cicloId: string, fecha = INICIO) => registrarLabor(s, { cicloId, fecha, tipoDeLaborId: tipoId });
const anularLabor = (laborId: string) => anular(s, `/api/cultivos/labores/${laborId}`);
const saldoAl = (cicloId: string, fecha: string) => saldoDeAperturaAl(s, cicloId, fecha);

async function reporte(clave: string, desde: string, hasta: string) {
  const respuesta = await propietario().get(`/api/cultivos/reportes/${clave}?desde=${desde}&hasta=${hasta}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.filas as Record<string, string>[];
}

beforeAll(async () => {
  s = await armarEscenarioDeCostos(entorno, 'fechaconcostos');
  rubroId = await crearRubro(s.e.siembras);
  tipoId = await prepararLabores(entorno, s, rubroId);
});

describe('la fecha de inicio con costos de Cultivos', () => {
  it('se rechaza con una labor antes de la fecha nueva, y anulada se acepta sin contar en ningún corte', async () => {
    const cicloId = await cicloNuevo(s);
    const saldo = { fechaDeCorte: CORTE, renglones: [{ rubroId, monto: '25000.00' }] };
    expect((await propietario().post(rutaDeSaldo(cicloId), saldo)).estado).toBe(200);
    const registrada = await labor(cicloId);
    expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);

    const rechazado = await cambiar(NUEVA);
    await anularLabor(registrada.cuerpo.id);
    const aceptado = await cambiar(NUEVA);

    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'fecha_de_inicio_con_costos_de_cultivos',
      detalles: { cantidad: 1, primera: INICIO, porTipo: { labor: 1 } },
    });
    expect(aceptado.estado, JSON.stringify(aceptado.cuerpo)).toBe(200);
    expect(await saldoAl(cicloId, '2026-07-31')).toBe(2_500_000);
    const [enProceso] = await reporte('cultivos-en-proceso', '2026-07-01', '2026-07-31');
    expect(enProceso).toMatchObject({ costoAcumulado: '25000.00' });

    expect((await labor(cicloId, '2026-08-05')).estado).toBe(201);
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
    const respuesta = await cambiar(INICIO);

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
      const [registrada, fecha] = await Promise.all([labor(cicloId, '2026-09-10'), cambiar('2026-10-01')]);

      expect([registrada.estado, fecha.estado].filter((estado) => estado >= 500)).toEqual([]);
      expect(registrada.estado === 201 && fecha.estado === 200).toBe(false);
      if (registrada.estado === 201) await anularLabor(registrada.cuerpo.id);
      if (fecha.estado === 200) expect((await cambiar(NUEVA)).estado).toBe(200);
    }
  });

  it('con la cosecha o la aplicación vigentes la frena primero Inventarios', async () => {
    const cicloId = await cicloNuevo(s);
    await aplicarInsumos(s, cicloId, '2026-09-05');

    const respuesta = await cambiar('2026-10-01');

    expect(respuesta.cuerpo.error.codigo).toBe('inventario_con_fecha_fuera_de_la_carga');
  });
});
