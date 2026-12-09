import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let escenario: EscenarioDeSiembras;
let rubroId: string;
let contador = 0;

const presupuestoDe = (cicloId: string) => `${RUTA_DE_CICLOS}/${cicloId}/presupuesto`;

async function cicloNuevo(cambios: Record<string, unknown> = {}): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `PR-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await escenario.cuenta.propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `PRE-${contador}`, ...cambios }),
  );
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
}

const renglon = (cambios: Record<string, unknown> = {}) => ({
  rubroId,
  concepto: 'Fertilizante',
  mes: '2026-05-01',
  cantidad: '10',
  unidad: 'qq',
  costoUnitario: '250.50',
  ...cambios,
});

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariopresupuesto');
  const rubro = await escenario.cuenta.propietario.post('/api/cultivos/rubros', {
    nombre: 'Insumos',
    orden: 1,
    activo: true,
  });
  rubroId = rubro.cuerpo.id;
});

describe('presupuesto de un ciclo por API', () => {
  it('calcula el monto en centavos de cantidad por costo unitario', async () => {
    const cicloId = await cicloNuevo();

    const creado = await escenario.cuenta.propietario.post(presupuestoDe(cicloId), renglon());
    const lista = await escenario.cuenta.propietario.get(presupuestoDe(cicloId));

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo.monto).toBe('2505.00');
    expect(lista.cuerpo).toContainEqual(creado.cuerpo);
  });

  it('rechaza con 400 una cantidad por costo que desborda el monto', async () => {
    const cicloId = await cicloNuevo();

    const respuesta = await escenario.cuenta.propietario.post(
      presupuestoDe(cicloId),
      renglon({ cantidad: '9999999999', costoUnitario: '999999999' }),
    );

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('renglon_de_presupuesto_invalido');
  });

  it('al quitar un renglón deja rastro en la auditoría', async () => {
    const cicloId = await cicloNuevo();
    const creado = await escenario.cuenta.propietario.post(presupuestoDe(cicloId), renglon());

    const quitado = await escenario.cuenta.propietario.delete(`${presupuestoDe(cicloId)}/${creado.cuerpo.id}`);

    expect(quitado.estado).toBe(204);
    expect((await auditoriaDe(cicloId)).map((a) => a.accion)).toContain('eliminar');
  });

  it('copia el renglón de otro ciclo desplazando los meses', async () => {
    const origen = await cicloNuevo();
    const destino = await cicloNuevo({ fechaDeSiembraPlaneada: '2026-07-01' });
    await escenario.cuenta.propietario.post(presupuestoDe(origen), renglon());

    const copiado = await escenario.cuenta.propietario.post(`${presupuestoDe(destino)}/copiar`, {
      desdeCicloId: origen,
    });

    expect(copiado.cuerpo).toHaveLength(1);
    expect(copiado.cuerpo[0]).toMatchObject({ mes: '2026-07-01', monto: '2505.00' });
  });

  it('sin el permiso de costos no se ve el dinero', async () => {
    const cicloId = await cicloNuevo();
    const sinCostos: ClienteApi = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Costos',
      permisos: ['cultivos.ciclos.ver', 'cultivos.ciclos.editar'],
    });

    const lectura = await sinCostos.get(presupuestoDe(cicloId));
    const escritura = await sinCostos.post(presupuestoDe(cicloId), renglon());

    expect([lectura.estado, escritura.estado]).toEqual([403, 403]);
  });

  it('exporta y revisa en ensayo el Excel del presupuesto', async () => {
    const cicloId = await cicloNuevo();
    await escenario.cuenta.propietario.post(presupuestoDe(cicloId), renglon());
    const exportado = await escenario.cuenta.propietario.get(`${presupuestoDe(cicloId)}/exportar`);

    const ensayo = await escenario.cuenta.propietario.subirImagen(
      'POST',
      `${presupuestoDe(cicloId)}/importar?ensayo=true`,
      {
        nombreArchivo: 'presupuesto.xlsx',
        tipoMime: TIPO_XLSX,
        contenido: exportado.cuerpo,
      },
    );

    expect(exportado.estado).toBe(200);
    expect(ensayo.cuerpo).toMatchObject({ guardado: false, filas: 1 });
  });
});

describe('Excel de ciclos y plantaciones por API', () => {
  it('lo exportado se revisa de nuevo y la plantilla se baja', async () => {
    const parcelaId = await crearParcelaSembrable(escenario, { codigo: `PX-${(contador += 1)}`, uso: 'cultivo_anual' });
    await escenario.cuenta.propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(escenario, parcelaId, { codigo: 'XL-1' }));
    const exportado = await escenario.cuenta.propietario.get(`${RUTA_DE_CICLOS}/exportar`);
    const plantilla = await escenario.cuenta.propietario.get(`${RUTA_DE_CICLOS}/plantilla`);
    const plantaciones = await escenario.cuenta.propietario.get('/api/cultivos/plantaciones/plantilla');

    const revision = await escenario.cuenta.propietario.subirImagen('POST', `${RUTA_DE_CICLOS}/importar?ensayo=true`, {
      nombreArchivo: 'ciclos.xlsx',
      tipoMime: TIPO_XLSX,
      contenido: exportado.cuerpo,
    });

    expect([exportado.estado, plantilla.estado, plantaciones.estado]).toEqual([200, 200, 200]);
    expect(revision.cuerpo).toMatchObject({ guardado: false, filas: expect.any(Number) });
  });
});
