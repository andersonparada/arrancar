/** CU-8, decisión 3 del 2026-12-16 y decisión 1 del 2026-12-21: el cierre deja el método con que midió el costo conjunto (la copia del ciclo) y no lo pierde al reabrir. */
import { beforeAll, describe, expect, it } from 'vitest';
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
  e = await armarEscenarioDeAsignaciones(entorno, 'metododelcierre');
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

describe('el método del cierre', () => {
  it('guarda los tres valores de la configuración y su origen, y los conserva al reabrir', async () => {
    const cicloId = await cicloConCosecha('MET-1');

    const cierre = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    const metodo = {
      coproductoAparte: 'equivalente_por_valor',
      subproductoAparte: 'valor_neto_con_tope',
      sinProduccionEsperada: 'avisar',
      origen: 'copia_del_ciclo',
    };
    expect(cierre.cuerpo.cierre.metodo).toEqual(metodo);
    const reabierto = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, {
      motivo: 'Corregir una cosecha',
    });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(reabierto.cuerpo.cierre.metodo).toEqual(metodo);
  });

  it('quien no ve costos también recibe el método: no lleva montos', async () => {
    const cicloId = await cicloConCosecha('MET-2');

    const cierre = await sinCostos.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.metodo.origen).toBe('copia_del_ciclo');
    expect(cierre.cuerpo.cierre.costoReal).toBeNull();
  });
});
