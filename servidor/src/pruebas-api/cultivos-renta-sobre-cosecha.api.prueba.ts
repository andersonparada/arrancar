/**
 * La renta en porcentaje con cosechas (CU-7, dictamen del contador, punto 3): el tope es duro (% del contrato × lo
 * cosechado del ciclo en las parcelas del contrato) y el aviso de R-11 sale en cuanto hay una cosecha vigente, aunque
 * entre a costo cero y no deje fila en el auxiliar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { crearTerceroDePrueba } from './soporte/escenario-de-contratos.js';
import { cicloConContratoDe, cuerpoDeRentaDe } from './soporte/escenario-de-renta-en-especie.js';
import { relojDeLaAplicacionEn } from './soporte/reloj.js';

const entorno = usarEntornoApi();
// Sus datos tienen fechas de 2026.
relojDeLaAplicacionEn();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let contraparteId = '';

const propietario = () => propietarioDe(e);
const costosDe = async (cicloId: string) => (await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;

const porcentaje = () =>
  cicloConContratoDe(e, contraparteId, {
    formaDeRenta: 'especie_porcentaje',
    periodicidad: 'por_cosecha',
    cantidadPorPeriodo: null,
    porcentajeDeCosecha: '20',
  });

const devengar = (contratoId: string, cicloId: string, cantidad: string) =>
  propietario().post(`${RUTA}/renta-en-especie`, cuerpoDeRentaDe(e, { contratoId, articuloId, cicloId }, { cantidad }));

const cosechar = (cicloId: string, cantidad: string) =>
  propietario().post('/api/cultivos/cosechas', {
    cicloId,
    fecha: '2026-05-20',
    bodegaId,
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentasobrecosecha');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Dueño de la Tierra, S. A.');
});

describe('la renta en porcentaje con cosecha', () => {
  it('no pasa del % del contrato sobre lo cosechado, con la renta ya devengada contada', async () => {
    const { cicloId, contratoId } = await porcentaje();
    const cosecha = await cosechar(cicloId, '100');

    const sobrepasa = await devengar(contratoId, cicloId, '20.0001');
    const justa = await devengar(contratoId, cicloId, '20');

    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(sobrepasa.estado).toBe(422);
    expect(sobrepasa.cuerpo.error).toMatchObject({ codigo: 'renta_excede_la_cosecha' });
    expect(justa.estado, JSON.stringify(justa.cuerpo)).toBe(201);
  });

  it('el aviso de R-11 sale con una cosecha de costo cero, que no deja fila en el auxiliar', async () => {
    const { cicloId, contratoId } = await porcentaje();
    const antes = await costosDe(cicloId);

    const cosecha = await cosechar(cicloId, '50');
    const despues = await costosDe(cicloId);
    await devengar(contratoId, cicloId, '10');

    expect(antes.avisos).toEqual([]);
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    expect(cosecha.cuerpo.costoTotal).toBe('0.00');
    expect(despues.avisos).toEqual([expect.objectContaining({ codigo: 'renta_en_especie_sin_devengar' })]);
    expect((await costosDe(cicloId)).avisos).toEqual([]);
  });
});
