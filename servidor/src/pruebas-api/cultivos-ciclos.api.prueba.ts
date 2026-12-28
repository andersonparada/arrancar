import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS as RUTA,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { RUTA_DE_PARCELAS } from './soporte/escenario-de-parcelas.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let contador = 0;

const codigoNuevo = () => `C-${(contador += 1)}`;
const crearCiclo = (parcelaId: string, cambios: Record<string, unknown> = {}) =>
  escenario.cuenta.propietario.post(RUTA, cuerpoDeCiclo(escenario, parcelaId, { codigo: codigoNuevo(), ...cambios }));
const parcelaAnual = () => crearParcelaSembrable(escenario, { codigo: `PA-${(contador += 1)}`, uso: 'cultivo_anual' });

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariociclos');
});

describe('ciclos por API', () => {
  it('se registran con su área convertida a m2 y se leen', async () => {
    const parcelaId = await parcelaAnual();

    const creado = await crearCiclo(parcelaId);
    const leido = await escenario.cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`);

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo).toMatchObject({ estado: 'planificado', clase: 'anual' });
    expect(creado.cuerpo.parcelas[0]).toMatchObject({ parcelaId, areaSembradaM2: '3493.69' });
    expect(leido.cuerpo).toEqual(creado.cuerpo);
  });

  it('rechaza una parcela sin uso de cultivo y una clase que el cultivo no admite', async () => {
    const sinUso = await escenario.cuenta.propietario.post(RUTA_DE_PARCELAS, {
      localidadId: escenario.localidadId,
      tipoId: escenario.tipoId,
      codigo: 'SU-1',
      nombre: 'Sin uso',
      formaDeTenencia: 'propia',
    });
    const parcelaId = await parcelaAnual();

    const sinUsoDeCultivo = await crearCiclo(sinUso.cuerpo.id);
    const claseIncorrecta = await crearCiclo(parcelaId, { clase: 'campana' });

    expect(sinUsoDeCultivo.cuerpo.error.codigo).toBe('parcela_sin_uso_de_cultivo');
    expect(sinUsoDeCultivo.cuerpo.error.mensaje).toContain('(uso en esa fecha: ninguno)');
    expect(claseIncorrecta.cuerpo.error.codigo).toBe('clase_de_ciclo_no_admitida');
  });

  it('no deja sembrar más de lo que mide la superficie útil', async () => {
    const parcelaId = await parcelaAnual();

    const grande = await crearCiclo(parcelaId, { parcelas: [{ parcelaId, cantidad: '1.5', unidad: 'manzana' }] });

    expect(grande.estado).toBe(422);
    expect(grande.cuerpo.error.codigo).toBe('area_sembrada_mayor_que_util');
  });

  it('dos ciclos a la vez en la misma parcela: solo cabe uno', async () => {
    const parcelaId = await parcelaAnual();
    const grande = [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }];

    const resultados = await Promise.all([
      crearCiclo(parcelaId, { parcelas: grande }),
      crearCiclo(parcelaId, { parcelas: grande }),
    ]);

    expect(resultados.map((r) => r.estado).sort()).toEqual([201, 422]);
    const rechazado = resultados.find((r) => r.estado === 422)!;
    expect(rechazado.cuerpo.error.codigo).toBe('area_sembrada_mayor_que_util');
  });

  it('un ciclo anulado libera su área y deja rastro en la auditoría', async () => {
    const parcelaId = await parcelaAnual();
    const grande = [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }];
    const primero = await crearCiclo(parcelaId, { parcelas: grande });

    const anulado = await escenario.cuenta.propietario.post(`${RUTA}/${primero.cuerpo.id}/anular`, {
      motivo: 'Se cambió el plan',
    });
    const segundo = await crearCiclo(parcelaId, { parcelas: grande });

    expect(anulado.cuerpo.estado).toBe('anulado');
    expect(segundo.estado).toBe(201);
    expect((await auditoriaDe(primero.cuerpo.id)).map((a) => a.accion)).toContain('anular');
  });

  it('el código de un ciclo no se repite en la empresa', async () => {
    const parcelaId = await parcelaAnual();
    const primero = await crearCiclo(parcelaId, {
      codigo: 'REPE-1',
      parcelas: [{ parcelaId, cantidad: '0.1', unidad: 'manzana' }],
    });
    const repetido = await crearCiclo(parcelaId, {
      codigo: 'REPE-1',
      parcelas: [{ parcelaId, cantidad: '0.1', unidad: 'manzana' }],
    });

    expect(primero.estado).toBe(201);
    expect(repetido.estado).toBe(409);
  });
});

describe('avisos de Parcelas atendidos por Cultivos', () => {
  it('no deja inactivar ni eliminar una parcela con un ciclo abierto', async () => {
    const parcelaId = await parcelaAnual();
    await crearCiclo(parcelaId);

    const inactivar = await escenario.cuenta.propietario.post(`${RUTA_DE_PARCELAS}/${parcelaId}/inactivar`, {});
    const eliminar = await escenario.cuenta.propietario.delete(`${RUTA_DE_PARCELAS}/${parcelaId}`);

    expect(inactivar.cuerpo.error.codigo).toBe('parcela_con_ciclo_abierto');
    expect(eliminar.estado).toBe(422);
  });

  it('no deja bajar la superficie útil por debajo de lo sembrado', async () => {
    const parcelaId = await parcelaAnual();
    await crearCiclo(parcelaId, { parcelas: [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }] });

    const medicion = await escenario.cuenta.propietario.post(`${RUTA_DE_PARCELAS}/${parcelaId}/mediciones`, {
      vigenteDesde: '2026-02-01',
      fuente: 'escritura',
      cantidadOriginal: '2',
      unidadOriginal: 'manzana',
      cantidadUtil: '0.5',
    });

    expect(medicion.estado).toBe(422);
  });

  it('no deja cerrar el uso de cultivo mientras el ciclo siga abierto', async () => {
    const parcelaId = await parcelaAnual();
    await crearCiclo(parcelaId);
    const parcela = await escenario.cuenta.propietario.get(`${RUTA_DE_PARCELAS}/${parcelaId}`);
    const usoId = parcela.cuerpo.usos[0].id as string;

    const cierre = await escenario.cuenta.propietario.post(`/api/parcelas/usos/${usoId}/cerrar`, {
      hasta: '2026-02-01',
    });

    expect(cierre.estado).toBe(422);
  });
});
