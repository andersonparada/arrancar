import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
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

const RUTA = '/api/cultivos/perdidas';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let contador = 0;

interface CicloConParcela {
  cicloId: string;
  parcelaId: string;
}

/** Un ciclo con Q20.00 de insumos cargados (su saldo en proceso). */
async function cicloConCosto(): Promise<CicloConParcela> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `PD-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `PER-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: `Rubro ${contador}`, orden: 1, activo: true });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId,
    fecha: '2026-05-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return { cicloId, parcelaId };
}

const cuerpoDePerdida = ({ cicloId, parcelaId }: CicloConParcela, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-09-15',
  causa: 'granizo',
  parcelas: [{ parcelaId, superficieM2: '1000' }],
  porcentaje: '25',
  soporte: 'acta_notarial',
  ...cambios,
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioperdidas');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
});

describe('pérdidas por API', () => {
  it('toman el porcentaje del saldo, restan del ciclo y quedan consultables', async () => {
    const ciclo = await cicloConCosto();

    const creada = await propietario.post(RUTA, cuerpoDePerdida(ciclo));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ monto: '5.00', estado: 'vigente', causa: 'granizo', avisos: [] });
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/costos`)).cuerpo;
    expect(costos.filas.map((f: { origen: string }) => f.origen).sort()).toEqual(['insumos', 'perdida']);
    expect((await propietario.get(`${RUTA}/${creada.cuerpo.id}`)).cuerpo.parcelas).toHaveLength(1);
    const lista = (await propietario.get(`${RUTA}?cicloId=${ciclo.cicloId}`)).cuerpo as unknown[];
    expect(lista).toHaveLength(1);
  });

  it('sin acta guarda con el aviso, y un monto mayor que el saldo se rechaza', async () => {
    const ciclo = await cicloConCosto();

    const sinActa = await propietario.post(RUTA, cuerpoDePerdida(ciclo, { soporte: 'ninguno' }));
    const demasiado = await propietario.post(RUTA, cuerpoDePerdida(ciclo, { porcentaje: null, monto: '999.00' }));

    expect(sinActa.cuerpo.avisos.map((a: { codigo: string }) => a.codigo)).toEqual(['perdida_sin_acta']);
    expect(demasiado.cuerpo.error.codigo).toBe('perdida_mayor_que_saldo');
  });

  it('una pérdida con fecha anterior a otra no pasa de lo que hoy queda en proceso', async () => {
    const ciclo = await cicloConCosto();
    const total = await propietario.post(RUTA, cuerpoDePerdida(ciclo, { porcentaje: '100' }));

    const anterior = await propietario.post(RUTA, cuerpoDePerdida(ciclo, { fecha: '2026-09-01', porcentaje: '100' }));

    expect(total.estado, JSON.stringify(total.cuerpo)).toBe(201);
    expect(anterior.cuerpo.error.codigo).toBe('perdida_mayor_que_saldo');
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/costos`)).cuerpo;
    const saldo = costos.filas.reduce((suma: number, f: { monto: string }) => suma + Number(f.monto), 0);
    expect(saldo).toBe(0);
  });

  it('exige el porcentaje o el monto y una parcela del ciclo', async () => {
    const ciclo = await cicloConCosto();

    const ninguno = await propietario.post(RUTA, cuerpoDePerdida(ciclo, { porcentaje: null }));
    const ajena = await propietario.post(
      RUTA,
      cuerpoDePerdida(ciclo, { parcelas: [{ parcelaId: crypto.randomUUID(), superficieM2: '10' }] }),
    );

    expect(ninguno.estado).toBe(400);
    expect(ajena.estado).toBe(400);
  });

  it('anular devuelve el costo al ciclo, deja el rastro y no se repite', async () => {
    const ciclo = await cicloConCosto();
    const creada = await propietario.post(RUTA, cuerpoDePerdida(ciclo));

    const anulada = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Se anotó dos veces' });
    const otra = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'otra vez' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se anotó dos veces' });
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/costos`)).cuerpo;
    expect(Number(costos.costoReal)).toBe(20);
    expect(otra.cuerpo.error.codigo).toBe('perdida_ya_anulada');
    expect(await auditoriaDe(creada.cuerpo.id)).toEqual([{ accion: 'anular', recurso: 'cultivos.perdidas' }]);
  });

  it('quien no tiene los permisos de pérdidas recibe 403', async () => {
    const ciclo = await cicloConCosto();
    const sinPermisos = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Perdidas',
      permisos: ['cultivos.ciclos.ver'],
    });

    expect((await sinPermisos.get(RUTA)).estado).toBe(403);
    expect((await sinPermisos.post(RUTA, cuerpoDePerdida(ciclo))).estado).toBe(403);
  });
});
