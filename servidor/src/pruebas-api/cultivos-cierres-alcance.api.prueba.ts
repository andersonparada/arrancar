/**
 * CU-8, correcciones de la revisión: un ciclo con pérdidas y sin cosecha se cierra (su saldo es deterioro), el aviso de
 * subproducto pendiente y el cierre visto desde otra localidad y desde otra empresa.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let ajeno: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let articuloId = '';
let contador = 0;

/** Un ciclo con Q20.00 de insumos aplicados el 10 de mayo. */
async function cicloConCosto(): Promise<{ cicloId: string; parcelaId: string }> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `CA-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: `CAC-${contador}` }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: `Rubro ${contador}`, orden: 1, activo: true });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId,
    fecha: '2026-05-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return { cicloId, parcelaId };
}

const perder = (ciclo: { cicloId: string; parcelaId: string }, porcentaje: string) =>
  propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId: ciclo.cicloId, fecha: '2026-09-15', causa: 'granizo', soporte: 'acta_notarial', porcentaje },
    parcelas: [{ parcelaId: ciclo.parcelaId, superficieM2: '1000' }],
  });

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'propietariocierresalcance');
  ajeno = await armarEscenarioDeSiembras(entorno, 'propietarioajenocierres');
  propietario = e.cuenta.propietario;
  const referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  articuloId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad: '1000', costoTotal: '2000.00' }],
  });
});

describe('un ciclo con pérdidas y sin cosecha', () => {
  it('se cierra: el saldo que queda después de las pérdidas es deterioro y no hay documento de Inventarios', async () => {
    const ciclo = await cicloConCosto();
    expect((await perder(ciclo, '25')).estado).toBe(201);

    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cerrar`, {});

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({ deterioro: '15.00', ajustado: '0.00', documentosDeInventarioIds: [] });
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/costos`)).cuerpo;
    const saldo = costos.filas.reduce((suma: number, f: { monto: string }) => suma + Number(f.monto), 0);
    expect(costos.filas.map((f: { origen: string }) => f.origen)).toContain('deterioro_del_ciclo');
    expect(saldo).toBe(0);
  });

  it('con pérdida total (100 %) también se cierra, con tope de renta cero y sin deterioro', async () => {
    const ciclo = await cicloConCosto();
    expect((await perder(ciclo, '100')).estado).toBe(201);

    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cerrar`, {});

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({ deterioro: '0.00' });
  });
});

describe('el cierre desde otra localidad y otra empresa', () => {
  let sinLocalidad: ClienteApi;

  beforeAll(async () => {
    sinLocalidad = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Sinlocalidad',
      apellidos: 'Cierre',
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.cerrar', 'cultivos.ciclos.reabrir', 'cultivos.costos.ver'],
    });
  });

  it('quien no tiene la localidad del ciclo, y quien es de otra empresa, no lo cierra, reabre ni ve su cierre (404)', async () => {
    const ciclo = await cicloConCosto();
    await perder(ciclo, '25');
    await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cerrar`, {});

    for (const cliente of [sinLocalidad, ajeno.cuenta.propietario]) {
      const respuestas = [
        await cliente.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cerrar`, {}),
        await cliente.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/reabrir`, { motivo: 'Prueba' }),
        await cliente.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cierre`),
        await cliente.post(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cierre/propuesta`, {}),
      ];
      expect(respuestas.map((r) => r.estado)).toEqual([404, 404, 404, 404]);
    }
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}`)).cuerpo.estado).toBe('cerrado');
  });
});
