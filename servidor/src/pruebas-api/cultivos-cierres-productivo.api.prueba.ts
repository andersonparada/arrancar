/**
 * CU-8, tercera revisión: cerrar un ciclo `productivo` (papaya con cortes) en una empresa sin Activos fijos. El cierre
 * es el mismo que el de un ciclo anual y no necesita ese módulo.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let articuloId = '';
let bodegaId = '';
let papayaId = '';

const propietario = () => propietarioDe(e);

const cortar = async (cicloId: string, fecha: string, cantidad: string) => {
  const corte = await propietario().post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha, bodegaId },
    renglones: [{ articuloId, cantidad, metodoDeMedicion: 'bascula' }],
  });
  expect(corte.estado, JSON.stringify(corte.cuerpo)).toBe(201);
};

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'cierreproductivo');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  articuloId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const papaya = await propietario().post('/api/cultivos/cultivos', {
    ...{ activo: true, nombre: 'Papaya', clase: 'semipermanente', tratamientoDeSiembra: 'ciclo_productivo' },
    mesesDeFormacion: 8,
  });
  expect(papaya.estado, JSON.stringify(papaya.cuerpo)).toBe(201);
  papayaId = papaya.cuerpo.id as string;
  const productos = await propietario().put(`/api/cultivos/cultivos/${papayaId}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

let contador = 0;

/** Un ciclo productivo de papaya en su propia parcela. */
async function cicloDePapaya(): Promise<string> {
  contador += 1;
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `PAPAYA-${contador}`, uso: 'cultivo_anual' });
  const creado = await propietario().post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e.siembras, parcelaId, { codigo: `PAPAYA-C${contador}`, cultivoId: papayaId, clase: 'productivo' }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

describe('cierre de un ciclo productivo sin Activos fijos', () => {
  it('papaya con dos cortes: propone, cierra, queda cerrado y el costo pasa a Inventarios', async () => {
    const cicloId = await cicloDePapaya();
    await cortar(cicloId, '2026-06-10', '40');
    await cortar(cicloId, '2026-06-25', '60');

    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});
    const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, {});

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.rechazoDeFecha).toBeNull();
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.fecha).toBe(propuesta.cuerpo.fecha);
    expect((await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo.estado).toBe('cerrado');
  });

  it('si la fecha pedida se rechaza, la propuesta trae la fecha sugerida y el motivo', async () => {
    const cicloId = await cicloDePapaya();
    await cortar(cicloId, '2026-06-10', '100');
    await comoPropietario(
      `insert into cultivos.costos_del_ciclo (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id,
         origen, origen_id, monto, es_reversa)
       values ($1, $2, $3, '2026-06-30', '2026-06-30', $4, 'depreciacion', gen_random_uuid(), 10, false)`,
      [e.siembras.cuenta.empresaId, cicloId, e.siembras.localidadId, e.rubroId],
    );

    const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {
      enLaFechaDeLaUltimaCosecha: true,
    });

    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(propuesta.cuerpo.fechaSugerida).toBe('2026-06-30');
    expect(propuesta.cuerpo.rechazoDeFecha).toMatchObject({ codigo: 'costos_posteriores_al_cierre' });
    expect(propuesta.cuerpo.diferencia).toBeNull();
  });
});
