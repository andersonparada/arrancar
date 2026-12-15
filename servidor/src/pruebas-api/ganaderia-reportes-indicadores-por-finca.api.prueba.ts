import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_REPORTES as RUTA, nuevoAnimalDeReporte } from './ganaderia-reportes.soporte.js';

const entorno = usarEntornoApi();
const PERIODO = 'desde=2026-01-01&hasta=2026-12-31';
let cuenta: CuentaDePrueba;
let fincaA: string;
let fincaB: string;

async function indicadores(finca?: string) {
  const filtro = finca ? `&localidadId=${finca}` : '';
  const respuesta = await cuenta.propietario.get(`${RUTA}/indicadores-reproductivos?${PERIODO}${filtro}`);
  expect(respuesta.estado).toBe(200);
  return respuesta.cuerpo.porEspecie[0] as { vientresPromedio: number; partosConCriaViva: number } | undefined;
}

const suma = (fincas: ({ [clave: string]: number } | undefined)[], clave: string): number =>
  fincas.reduce((total, finca) => total + (finca?.[clave] ?? 0), 0);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    ...{ nombre: 'IndicadoresFinca', usuario: 'propietarioindicadoresfinca' },
    modulos: ['terceros', 'parcelas', 'ganaderia'],
  });
  fincaA = await crearLocalidadDePrueba(cuenta.propietario, 'IF-A');
  fincaB = await crearLocalidadDePrueba(cuenta.propietario, 'IF-B');
  const vaca = await nuevoAnimalDeReporte(cuenta, fincaA, { fechaDeAlta: '2026-01-01' });
  const traslado = await cuenta.propietario.post('/api/ganaderia/traslados', {
    ...{ fecha: '2026-02-01', animalIds: [vaca], localidadDeDestinoId: fincaB },
  });
  expect(traslado.estado).toBe(201);
  const parto = await cuenta.propietario.post('/api/ganaderia/partos', {
    ...{ madreId: vaca, fecha: '2026-06-01', tipo: 'normal' },
    crias: [{ sexo: 'hembra', arete: 'CRIA-IF-1' }],
  });
  expect(parto.estado).toBe(201);
});

describe('los indicadores reproductivos por finca de una hembra trasladada (un mes en A, once en B, parió en B)', () => {
  it('la finca A lleva sus 31 hembra-días y ningún parto', async () => {
    expect(await indicadores(fincaA)).toMatchObject({ vientresPromedio: 0.08, partosConCriaViva: 0 });
  });

  it('la finca B lleva los 334 hembra-días y el parto', async () => {
    expect(await indicadores(fincaB)).toMatchObject({ vientresPromedio: 0.92, partosConCriaViva: 1 });
  });

  it('sin filtro salen los 365 hembra-días y el parto una sola vez, y A + B da lo mismo que la empresa', async () => {
    const [empresa, a, b] = [await indicadores(), await indicadores(fincaA), await indicadores(fincaB)];

    expect(empresa).toMatchObject({ vientresPromedio: 1, partosConCriaViva: 1 });
    expect(suma([a, b], 'vientresPromedio')).toBeCloseTo(1, 2);
    expect(suma([a, b], 'partosConCriaViva')).toBe(1);
  });
});

describe('las hembras trasladadas entre fincas en el período', () => {
  const trasladadas = async (finca?: string): Promise<number> => {
    const filtro = finca ? `&localidadId=${finca}` : '';
    const respuesta = await cuenta.propietario.get(`${RUTA}/indicadores-reproductivos?${PERIODO}${filtro}`);
    return respuesta.cuerpo.hembrasTrasladadas as number;
  };

  it('con filtro de la finca A o de la B es 1, y sin filtro es 0', async () => {
    expect(await trasladadas(fincaA)).toBe(1);
    expect(await trasladadas(fincaB)).toBe(1);
    expect(await trasladadas()).toBe(0);
  });
});
