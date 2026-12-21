/**
 * CU-8, hallazgos de la revisión: si el cierre no cuadra, el error no lleva montos (ni siquiera a quien ve costos) y no
 * queda un cierre a medias. El descuadre se fuerza sumando un centavo al saldo que revisa el dominio.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as Cuadre from '../modulos/cultivos/dominio/cuadre-de-la-liquidacion.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.mock('../modulos/cultivos/dominio/cuadre-de-la-liquidacion.js', async (importarOriginal) => {
  const original = await importarOriginal<typeof Cuadre>();
  return {
    ...original,
    exigirCuadreConElAuxiliar: (cierre: { saldoCentavos: number }, cicloId: string) =>
      original.exigirCuadreConElAuxiliar(
        { saldoCentavos: cierre.saldoCentavos + 1, mandadoAInventariosCentavos: 0, deterioroCentavos: 0 },
        cicloId,
      ),
  };
});

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let sinCostos: ClienteApi;
let bodegaId = '';
let insumoId = '';
let maizId = '';

const propietario = () => propietarioDe(e);

async function cicloConCosecha(codigo: string): Promise<string> {
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `P-${codigo}`, uso: 'cultivo_anual' });
  const creado = await propietario().post(RUTA_DE_CICLOS, cuerpoDeCiclo(e.siembras, parcelaId, { codigo }));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const aplicada = await propietario().post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId: e.rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const cosecha = await propietario().post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-15', bodegaId },
    renglones: [{ articuloId: maizId, cantidad: '5', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return cicloId;
}

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'cuadresinmontos');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  maizId = await crearArticuloDe(e.siembras.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  insumoId = await crearArticuloDe(e.siembras.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario(), {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const productos = await propietario().put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.00' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  sinCostos = await crearUsuarioConPermisos(entorno, e.siembras.cuenta, {
    ...{ nombres: 'Cuadre', apellidos: 'Sinmontos' },
    permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.cerrar', 'cultivos.cosechas.ver'],
  });
  const usuarioId = (await sinCostos.get('/api/sesion')).cuerpo.usuario.id as string;
  await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [e.siembras.localidadId] });
  await propietario().put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
});

describe('cierre_sin_cuadrar sin montos', () => {
  it('quien no ve costos recibe el código y el ciclo, sin llaves de montos', async () => {
    const cicloId = await cicloConCosecha('CSM-1');

    const rechazo = await sinCostos.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });

    expect(rechazo.cuerpo.error?.codigo, JSON.stringify(rechazo.cuerpo)).toBe('cierre_sin_cuadrar');
    expect(rechazo.cuerpo.error.detalles).toEqual({ cicloId });
    expect(JSON.stringify(rechazo.cuerpo)).not.toMatch(/Centavos|saldo|deterioro/i);
  });

  it('el cierre fallido no deja nada: el ciclo sigue en curso y se puede pedir de nuevo', async () => {
    const cicloId = await cicloConCosecha('CSM-2');

    const rechazo = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });

    expect(rechazo.cuerpo.error?.codigo).toBe('cierre_sin_cuadrar');
    const ciclo = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}`);
    expect(ciclo.cuerpo.estado).toBe('en_curso');
    const cierre = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/cierre`);
    expect(cierre.estado).toBe(404);
  });
});
