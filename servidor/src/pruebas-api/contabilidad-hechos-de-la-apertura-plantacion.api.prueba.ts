/**
 * CT-ORI-c: anular el inicio de producción de una plantación, el camino por el que hoy un módulo de origen anula el alta
 * de su activo. Si la apertura ya lo recogió, no cambian ni el activo ni la plantación.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import { armarApertura, exigir, type EmpresaDeApertura } from './soporte/escenario-de-apertura-de-activos.js';
import {
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import * as apertura from './soporte/escenario-de-hechos-de-la-apertura.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { fijarFechaDeInicio } from './soporte/escenario-de-saldos-de-activos.js';

const entorno = usarEntornoApi();
let siembras: EscenarioDeSiembras;
let empresa: EmpresaDeApertura;
let plantacionId = '';

/** Una plantación en formación con Q200.00 de insumos (toda la existencia) que entra en producción el 10 de abril. */
async function plantacionEnProduccion(): Promise<string> {
  const { propietario } = siembras.cuenta;
  const parcelaId = await crearParcelaSembrable(siembras, { codigo: 'APE-P', uso: 'cultivo_permanente' });
  const creada = await propietario.post(RUTA_DE_PLANTACIONES, {
    ...{ codigo: 'APE-PL', localidadId: siembras.localidadId, cultivoId: siembras.permanenteId },
    ...{ fechaDeSiembra: '2026-03-01', plantas: 1000 },
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  exigir(creada, 201);
  const referencias = await crearReferencias(propietario);
  const articuloId = await crearArticuloDe(siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const bodegaId = await crearBodega(propietario);
  const renglones = [{ articuloId, cantidad: '10', costoTotal: '200.00' }];
  await entrada(propietario, { bodegaId, fecha: '2026-03-01', renglones });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Abonos', orden: 1, activo: true });
  exigir(rubro, 201);
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId: creada.cuerpo.cicloDeFormacionId, fecha: '2026-03-15', bodegaId, rubroId: rubro.cuerpo.id },
    renglones: [{ articuloId, cantidad: '10' }],
  });
  exigir(aplicada, 201);
  const id = creada.cuerpo.id as string;
  exigir(await propietario.post(`${RUTA_DE_PLANTACIONES}/${id}/iniciar-produccion`, { fecha: '2026-04-10' }));
  return id;
}

beforeAll(async () => {
  siembras = await armarEscenarioDeSiembras(entorno, 'hechosplantacion', ['activos-fijos', 'contabilidad']);
  const { cuenta } = siembras;
  exigir(await fijarFechaDeInicio(cuenta, '2026-03-01'));
  const claseId = await claseDe(cuenta, 'Plantaciones productivas');
  empresa = { cuenta, claseId, cuentas: { activo: '', obra: '', acumulada: '', puente: '' } };
  plantacionId = await plantacionEnProduccion();
  await apertura.iniciar(empresa);
  await armarApertura(empresa);
});

describe('anular el inicio de producción recogido por la apertura', () => {
  it('se rechaza y la plantación sigue en producción', async () => {
    const { propietario } = empresa.cuenta;
    const antes = (await propietario.get(`${RUTA_DE_PLANTACIONES}/${plantacionId}`)).cuerpo;
    const accion = () =>
      propietario.post(`${RUTA_DE_PLANTACIONES}/${plantacionId}/anular-inicio`, { motivo: 'Fue un error' });

    await apertura.rechaza(entorno, empresa, {
      codigo: 'movimiento_incluido_en_la_apertura',
      dia: '10/04/2026',
      accion,
    });

    expect((await propietario.get(`${RUTA_DE_PLANTACIONES}/${plantacionId}`)).cuerpo).toEqual(antes);
  });
});
