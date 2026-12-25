/**
 * CU-9d (a): cargar, corregir y quitar el saldo inicial de un ciclo que ya tiene cargos, lo que lo impide y la lectura que
 * lo muestra antes (`diseno-cultivos.md`, «CU-9d: diseño de datos», casos 1 a 15).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { propietarioDe, RUTA_DE_ASIGNACIONES } from './soporte/escenario-de-asignaciones.js';
import { crearRubro, rutaDeSaldo } from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  aplicarInsumos,
  armarEscenarioDeCostos,
  asignarCompraAnterior,
  cicloNuevo,
  cosechar,
  CORTE_CON_COSTOS as CORTE,
  type EscenarioDeCostos,
} from './soporte/escenario-de-costos-con-saldo.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let s: EscenarioDeCostos;
let rubroDeJornales = '';

const propietario = () => propietarioDe(s.e);
const renglon = (monto: string) => ({ rubroId: rubroDeJornales, monto });
const cargar = (cicloId: string, monto = '25000.00', fechaDeCorte = CORTE) =>
  propietario().post(rutaDeSaldo(cicloId), { fechaDeCorte, renglones: [renglon(monto)] });
const corregir = (cicloId: string, monto: string) =>
  propietario().post(`${rutaDeSaldo(cicloId)}/corregir`, {
    ...{ fechaDeCorte: CORTE, motivo: 'Faltaban fletes' },
    renglones: [renglon(monto)],
  });
const quitar = (cicloId: string) => propietario().post(`${rutaDeSaldo(cicloId)}/anular`, { motivo: 'Me equivoqué' });
const leer = (cicloId: string) => propietario().get(rutaDeSaldo(cicloId));
const ciclo = async (cicloId: string) => (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
const enProceso = async (cicloId: string) =>
  (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal as string;
const codigos = (respuesta: { cuerpo: { avisos: { codigo: string }[] } }) =>
  respuesta.cuerpo.avisos.map(({ codigo }) => codigo);

beforeAll(async () => {
  s = await armarEscenarioDeCostos(entorno, 'saldoconcargos');
  rubroDeJornales = await crearRubro(s.e.siembras);
});

describe('el saldo inicial de un ciclo con cargos', () => {
  it('se carga, se corrige y se quita; al quitarlo el ciclo sigue en curso con su cargo', async () => {
    const cicloId = await cicloNuevo(s);
    await aplicarInsumos(s, cicloId);

    const cargado = await cargar(cicloId);
    const corregido = await corregir(cicloId, '25800.00');
    const trasCorregir = await enProceso(cicloId);
    const quitado = await quitar(cicloId);

    expect([cargado.estado, corregido.estado, quitado.estado], JSON.stringify(corregido.cuerpo)).toEqual([
      200, 200, 200,
    ]);
    expect(trasCorregir).toBe('26100.00');
    expect(await enProceso(cicloId)).toBe('300.00');
    expect(await ciclo(cicloId)).toMatchObject({ saldoInicialEn: null, estado: 'en_curso' });
  });

  it('lista las compras anteriores del ciclo y de la bolsa común y avisa de ellas y del corte', async () => {
    const cicloId = await cicloNuevo(s);
    await asignarCompraAnterior(s, cicloId);
    await asignarCompraAnterior(s, null, '300');

    const cargado = await cargar(cicloId, '25000.00', '2026-06-15');
    const lectura = await leer(cicloId);

    expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
    expect(
      cargado.cuerpo.comprasAnteriores.map((c: { destino: string; monto: string }) => [c.destino, c.monto]),
    ).toEqual([
      ['ciclo', '800.00'],
      ['bolsa', '300.00'],
    ]);
    expect(codigos(cargado)).toEqual([
      'compras_anteriores_en_ciclo_con_saldo',
      'compras_anteriores_en_bolsa_comun',
      'corte_distinto_del_dia_anterior',
    ]);
    expect(lectura.cuerpo).toMatchObject({
      ...{ fechaDeInicio: '2026-07-01', corteEsperado: CORTE, impedimento: null },
      saldo: { fechaDeCorte: '2026-06-15', total: '25000.00' },
    });
    expect(lectura.cuerpo.comprasAnteriores).toHaveLength(2);
  });

  it('con una cosecha que sacó costo no se toca; al anularla sí', async () => {
    const cicloId = await cicloNuevo(s);
    await aplicarInsumos(s, cicloId);
    const cosechaId = await cosechar(s, cicloId);

    const rechazado = await cargar(cicloId);
    const lectura = await leer(cicloId);
    await propietario().post(`/api/cultivos/cosechas/${cosechaId}/anular`, { motivo: 'Me equivoqué' });
    const aceptado = await cargar(cicloId);

    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'saldo_inicial_con_costo_salido',
      detalles: { causas: ['cosecha'] },
    });
    expect(lectura.estado).toBe(200);
    expect(lectura.cuerpo.impedimento.codigo).toBe('saldo_inicial_con_costo_salido');
    expect(aceptado.estado, JSON.stringify(aceptado.cuerpo)).toBe(200);
  });

  it('una cosecha que entró en Q0.00 no lo impide, pero se avisa', async () => {
    const cicloId = await cicloNuevo(s);
    await cosechar(s, cicloId);

    const cargado = await cargar(cicloId);
    const corregido = await corregir(cicloId, '24000.00');

    expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
    expect(codigos(cargado)).toContain('cosechas_sin_costo');
    expect(codigos(corregido)).toContain('cosechas_sin_costo');
    expect(await enProceso(cicloId)).toBe('24000.00');
  });

  it('en una división vigente no se toca ni el origen ni el nuevo, cada uno con su texto', async () => {
    const cicloId = await cicloNuevo(s);
    await aplicarInsumos(s, cicloId);
    const parcelaId = (await ciclo(cicloId)).parcelas[0].parcelaId as string;
    const division = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
      ...{ fecha: '2026-07-10', codigo: 'DIV-SALDO', nombre: 'Silo' },
      parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
    });

    const origen = await cargar(cicloId);
    const nuevo = await cargar(division.cuerpo.cicloNuevoId);

    expect(division.estado, JSON.stringify(division.cuerpo)).toBe(201);
    expect(origen.cuerpo.error.mensaje).toMatch(/^Este ciclo ya se dividió/);
    expect(nuevo.cuerpo.error.mensaje).toMatch(/^Este ciclo nació de una división/);
  });
});

describe('quién puede leerlo', () => {
  it('con solo los dos permisos ve la bolsa de su localidad y nada más (P-7)', async () => {
    const cicloId = await cicloNuevo(s);
    const otra = await crearLocalidadDePrueba(propietario(), 'SALDO-P7');
    await asignarCompraAnterior(s, null, '410');
    await asignarCompraAnterior(s, { localidadId: otra }, '420');
    const { cuenta, localidadId } = s.e.siembras;
    const usuario = await crearUsuarioConPermisos(entorno, cuenta, {
      ...{ nombres: 'Solodos', apellidos: 'Saldo' },
      permisos: ['cultivos.costos.ver', 'cultivos.ciclos.cargar-saldo-inicial'],
    });
    const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [localidadId] });

    const lectura = await usuario.get(rutaDeSaldo(cicloId));
    const cargado = await usuario.post(rutaDeSaldo(cicloId), {
      ...{ fechaDeCorte: CORTE },
      renglones: [renglon('100.00')],
    });

    expect([lectura.estado, cargado.estado], JSON.stringify(cargado.cuerpo)).toEqual([200, 200]);
    for (const { cuerpo } of [lectura, cargado]) {
      const bolsa = cuerpo.comprasAnteriores.filter((c: { destino: string }) => c.destino === 'bolsa');
      expect(bolsa.map((c: { monto: string }) => c.monto)).toContain('410.00');
      expect(bolsa.map((c: { monto: string }) => c.monto)).not.toContain('420.00');
      expect(Object.keys(bolsa[0]).sort()).toEqual([
        'anio',
        'asignacionId',
        'destino',
        'fecha',
        'fechaDelOrigen',
        'monto',
        'numero',
        'rubroId',
        'rubroNombre',
      ]);
    }
    const asignacion = lectura.cuerpo.comprasAnteriores[0].asignacionId as string;
    expect((await usuario.get(RUTA_DE_ASIGNACIONES)).estado).toBe(403);
    expect((await usuario.get(`${RUTA_DE_ASIGNACIONES}/${asignacion}`)).estado).toBe(403);
  });

  it('sin uno de los permisos responde 403 y un ciclo de otra localidad, 404', async () => {
    const cicloId = await cicloNuevo(s);
    const { cuenta } = s.e.siembras;
    const usuario = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Saldo', permisos });
    const sinCarga = await usuario('Solocostos', ['cultivos.costos.ver']);
    const deOtraLocalidad = await usuario('Otralocalidad', [
      'cultivos.costos.ver',
      'cultivos.ciclos.cargar-saldo-inicial',
    ]);
    const otra = await crearLocalidadDePrueba(propietario(), 'SALDO-2');
    const usuarioId = (await deOtraLocalidad.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [otra] });

    const respuestas = [await sinCarga.get(rutaDeSaldo(cicloId)), await deOtraLocalidad.get(rutaDeSaldo(cicloId))];

    expect(respuestas.map(({ estado }) => estado)).toEqual([403, 404]);
  });
});
