import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES as RUTA,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let contador = 0;

const parcelaPermanente = () =>
  crearParcelaSembrable(escenario, { codigo: `PP-${(contador += 1)}`, uso: 'cultivo_permanente' });

const cuerpoDePlantacion = (parcelaId: string, cambios: Record<string, unknown> = {}) => ({
  codigo: `PL-${(contador += 1)}`,
  localidadId: escenario.localidadId,
  cultivoId: escenario.permanenteId,
  fechaDeSiembra: '2026-03-01',
  plantas: 1200,
  parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  ...cambios,
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietarioplantaciones');
});

describe('plantaciones por API', () => {
  it('al registrarla abre su ciclo de formación', async () => {
    const parcelaId = await parcelaPermanente();

    const creada = await escenario.cuenta.propietario.post(RUTA, cuerpoDePlantacion(parcelaId));
    const ciclos = await escenario.cuenta.propietario.get(`${RUTA_DE_CICLOS}?clase=formacion`);

    expect(creada.estado).toBe(201);
    expect(creada.cuerpo).toMatchObject({ estado: 'en_formacion', plantas: 1200 });
    expect(ciclos.cuerpo).toContainEqual(
      expect.objectContaining({ plantacionId: creada.cuerpo.id, clase: 'formacion' }),
    );
  });

  it('no deja anular el ciclo de formación de una plantación en formación', async () => {
    const parcelaId = await parcelaPermanente();
    const creada = await escenario.cuenta.propietario.post(RUTA, cuerpoDePlantacion(parcelaId));
    const ciclos = await escenario.cuenta.propietario.get(`${RUTA_DE_CICLOS}?clase=formacion`);
    const formacion = ciclos.cuerpo.find((c: { plantacionId: string }) => c.plantacionId === creada.cuerpo.id);

    const anulada = await escenario.cuenta.propietario.post(`${RUTA_DE_CICLOS}/${formacion.id}/anular`, {
      motivo: 'Prueba',
    });

    expect(anulada.estado).toBe(422);
    expect(anulada.cuerpo.error.codigo).toBe('formacion_de_plantacion_vigente');
  });

  it('solo cambia sus datos descriptivos', async () => {
    const parcelaId = await parcelaPermanente();
    const creada = await escenario.cuenta.propietario.post(RUTA, cuerpoDePlantacion(parcelaId));

    const cambiada = await escenario.cuenta.propietario.put(`${RUTA}/${creada.cuerpo.id}`, {
      plantas: 1500,
      distanciamiento: '2 x 2 m',
    });

    expect(cambiada.cuerpo).toMatchObject({ plantas: 1500, distanciamiento: '2 x 2 m', codigo: creada.cuerpo.codigo });
  });

  it('no se registra una plantación de un cultivo anual ni sobre una parcela sin uso permanente', async () => {
    const parcelaId = await parcelaPermanente();
    const anual = await escenario.cuenta.propietario.post(
      RUTA,
      cuerpoDePlantacion(parcelaId, { cultivoId: escenario.anualId }),
    );
    const sinUso = await crearParcelaSembrable(escenario, { codigo: `PN-${(contador += 1)}`, uso: 'cultivo_anual' });
    const usoIncorrecto = await escenario.cuenta.propietario.post(RUTA, cuerpoDePlantacion(sinUso));

    expect(anual.estado).toBeGreaterThanOrEqual(400);
    expect(usoIncorrecto.cuerpo.error.codigo).toBe('parcela_sin_uso_de_cultivo');
  });

  it('no deja plantar en toda la parcela dos veces', async () => {
    const parcelaId = await parcelaPermanente();
    const grande = [{ parcelaId, cantidad: '0.8', unidad: 'manzana' }];

    const resultados = await Promise.all([
      escenario.cuenta.propietario.post(RUTA, cuerpoDePlantacion(parcelaId, { parcelas: grande })),
      escenario.cuenta.propietario.post(RUTA, cuerpoDePlantacion(parcelaId, { parcelas: grande })),
    ]);

    expect(resultados.map((r) => r.estado).sort()).toEqual([201, 422]);
  });
});
