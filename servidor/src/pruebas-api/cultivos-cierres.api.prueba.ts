/** Cierre y reapertura de ciclos (CU-8): liquidación, ajuste en Inventarios, reapertura, reglas y permisos. */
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
import { crearBodega, entrada, kardexDe } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const COSECHAS = '/api/cultivos/cosechas';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let maizId = '';
let contador = 0;

interface CicloDePrueba {
  cicloId: string;
  insumoId: string;
  rubroId: string;
}

/** Un ciclo con Q20.00 de insumos cargados el 10 de mayo (10 de las 100 unidades que costaron Q200). */
async function cicloConCosto(cultivoId: string = escenario.anualId): Promise<CicloDePrueba> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `CI-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `CIC-${contador}`, cultivoId }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: `Rubro ${contador}`, orden: 1, activo: true });
  const ciclo = { cicloId: creado.cuerpo.id as string, insumoId, rubroId: rubro.cuerpo.id as string };
  await aplicar(ciclo, { cantidad: '10', fecha: '2026-05-10' });
  return ciclo;
}

/** Aplica insumos al ciclo; cada unidad cuesta Q2.00. Devuelve el id de la aplicación. */
async function aplicar(ciclo: CicloDePrueba, datos: { cantidad: string; fecha: string }): Promise<string> {
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId: ciclo.cicloId,
    fecha: datos.fecha,
    bodegaId,
    rubroId: ciclo.rubroId,
    renglones: [{ articuloId: ciclo.insumoId, cantidad: datos.cantidad }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return aplicada.cuerpo.id as string;
}

async function cosechar(cicloId: string, cambios: Record<string, unknown> = {}): Promise<void> {
  const cosecha = await propietario.post(COSECHAS, {
    cicloId,
    fecha: '2026-09-15',
    bodegaId,
    renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
    ...cambios,
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
}

const cerrar = (cicloId: string, cuerpo: Record<string, unknown> = {}, cliente: ClienteApi = propietario) =>
  cliente.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, cuerpo);
const reabrir = (cicloId: string, motivo = 'Faltaba un costo', cliente: ClienteApi = propietario) =>
  cliente.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo });

async function saldoDelAuxiliar(cicloId: string): Promise<number> {
  const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
  return costos.filas.reduce((suma: number, fila: { monto: string }) => suma + Number(fila.monto), 0);
}

const valorDe = async (articuloId: string) =>
  Number(((await kardexDe(propietario, articuloId)).renglones.at(-1) as { saldoValor: string }).saldoValor);

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocierres');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  maizId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('cerrar un ciclo', () => {
  it('liquida la diferencia con un costo adicional en Inventarios, deja el saldo en cero y audita', async () => {
    const ciclo = await cicloConCosto();
    await cosechar(ciclo.cicloId);
    await aplicar(ciclo, { cantidad: '5', fecha: '2026-09-20' });
    const antes = await valorDe(maizId);

    const cierre = await cerrar(ciclo.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({
      estado: 'vigente',
      costoReal: '30.00',
      costoProvisional: '20.00',
      diferencia: '10.00',
      ajustado: '10.00',
      deterioro: '0.00',
    });
    expect(cierre.cuerpo.cierre.documentosDeInventarioIds).toHaveLength(1);
    expect(await valorDe(maizId)).toBe(antes + 10);
    expect(await saldoDelAuxiliar(ciclo.cicloId)).toBe(0);
    const ficha = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}`)).cuerpo;
    expect(ficha.estado).toBe('cerrado');
    const documento = await propietario.get(
      `/api/inventarios/documentos/${cierre.cuerpo.cierre.documentosDeInventarioIds[0]}`,
    );
    expect(documento.cuerpo).toMatchObject({
      moduloDeOrigen: 'cultivos',
      documentoDeOrigenId: cierre.cuerpo.cierre.id,
    });
    expect(await auditoriaDe(ciclo.cicloId)).toEqual([{ accion: 'cerrar', recurso: 'cultivos.ciclos' }]);
    const detalle = await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cierre`);
    expect(detalle.cuerpo).toMatchObject({ id: cierre.cuerpo.cierre.id, diferencia: '10.00' });
  });

  it('si el costo bajó después de cosechar, el cierre rebaja el costo de la entrada', async () => {
    const ciclo = await cicloConCosto();
    const segunda = await aplicar(ciclo, { cantidad: '5', fecha: '2026-06-10' });
    await cosechar(ciclo.cicloId);
    await propietario.post(`/api/cultivos/aplicaciones/${segunda}/anular`, { motivo: 'Se aplicó en otro ciclo' });
    const antes = await valorDe(maizId);

    const cierre = await cerrar(ciclo.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({ diferencia: '-10.00', ajustado: '-10.00' });
    expect(await valorDe(maizId)).toBe(antes - 10);
    expect(await saldoDelAuxiliar(ciclo.cicloId)).toBe(0);
  });

  it('el costo de la entrada baja a su valor neto (rebaja) y el exceso sale del ciclo como deterioro, sin cargarse a la entrada', async () => {
    const cultivoId = (
      await propietario.post('/api/cultivos/cultivos', {
        nombre: 'Maíz barato',
        clase: 'anual',
        diasDeCiclo: 120,
        activo: true,
      })
    ).cuerpo.id as string;
    const barato = await crearArticuloDe(escenario.cuenta, referencias, {
      tipoDeInventario: 'producto_terminado',
      manejaLotes: true,
    });
    await propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, {
      productos: [{ articuloId: barato, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '0.10' }],
    });
    const ciclo = await cicloConCosto(cultivoId);
    await cosechar(ciclo.cicloId, { renglones: [{ articuloId: barato, cantidad: '50' }] });
    await aplicar(ciclo, { cantidad: '5', fecha: '2026-09-20' });

    const cierre = await cerrar(ciclo.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({ diferencia: '10.00', ajustado: '-15.00', deterioro: '25.00' });
    expect(cierre.cuerpo.cierre.documentosDeInventarioIds).toHaveLength(1);
    expect(cierre.cuerpo.avisos).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: 'deterioro_posible' })]),
    );
    expect(await saldoDelAuxiliar(ciclo.cicloId)).toBe(0);
  });

  it('un ciclo sin cosechas, uno ya cerrado, una fecha anterior a la cosecha o con labores después se rechazan', async () => {
    const sinCosecha = await cicloConCosto();
    const conCosecha = await cicloConCosto();
    await cosechar(conCosecha.cicloId);
    await aplicar(conCosecha, { cantidad: '1', fecha: '2026-10-05' });

    const vacio = await cerrar(sinCosecha.cicloId);
    const anterior = await cerrar(conCosecha.cicloId, { fecha: '2026-09-01' });
    const conLaborDespues = await cerrar(conCosecha.cicloId, { fecha: '2026-09-20' });
    await cerrar(conCosecha.cicloId, { fecha: '2026-10-06' });
    const otraVez = await cerrar(conCosecha.cicloId);

    expect(vacio.cuerpo.error.codigo).toBe('ciclo_sin_cosecha');
    expect(anterior.cuerpo.error.codigo).toBe('fecha_de_cierre_anterior');
    expect(conLaborDespues.cuerpo.error.codigo).toBe('costos_posteriores_al_cierre');
    expect(otraVez.cuerpo.error.codigo).toBe('ciclo_no_abierto');
    expect((await propietario.get(`${RUTA_DE_CICLOS}/${sinCosecha.cicloId}`)).cuerpo.estado).not.toBe('cerrado');
  });

  it('con la fecha de la última cosecha el cierre cae en esa fecha', async () => {
    const ciclo = await cicloConCosto();
    await cosechar(ciclo.cicloId);

    const cierre = await cerrar(ciclo.cicloId, { enLaFechaDeLaUltimaCosecha: true });

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.fecha).toBe('2026-09-15');
  });
});

describe('reabrir un ciclo', () => {
  it('anula el ajuste en Inventarios, devuelve el saldo al ciclo y deja volver a cerrar', async () => {
    const ciclo = await cicloConCosto();
    await cosechar(ciclo.cicloId);
    await aplicar(ciclo, { cantidad: '5', fecha: '2026-09-20' });
    const antes = await valorDe(maizId);
    const cierre = (await cerrar(ciclo.cicloId)).cuerpo.cierre;

    const reabierto = await reabrir(ciclo.cicloId);

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(reabierto.cuerpo.cierre).toMatchObject({
      id: cierre.id,
      estado: 'revertido',
      motivoDeReversion: 'Faltaba un costo',
    });
    expect(await valorDe(maizId)).toBe(antes);
    expect(await saldoDelAuxiliar(ciclo.cicloId)).toBe(10);
    const ficha = (await propietario.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}`)).cuerpo;
    expect(ficha).toMatchObject({ estado: 'en_curso', fechaDeCierre: null });
    const documento = await propietario.get(`/api/inventarios/documentos/${cierre.documentosDeInventarioIds[0]}`);
    expect(documento.cuerpo.estado).toBe('anulado');
    expect((await auditoriaDe(ciclo.cicloId)).map((fila) => fila.accion)).toEqual(['cerrar', 'reabrir']);

    const segundo = await cerrar(ciclo.cicloId);
    expect(segundo.estado, JSON.stringify(segundo.cuerpo)).toBe(200);
    expect(segundo.cuerpo.cierre.id).not.toBe(cierre.id);
    expect(await valorDe(maizId)).toBe(antes + 10);
    expect(await saldoDelAuxiliar(ciclo.cicloId)).toBe(0);
  });

  it('un ciclo abierto no se reabre y sin motivo se rechaza', async () => {
    const ciclo = await cicloConCosto();

    const abierto = await reabrir(ciclo.cicloId);

    expect(abierto.cuerpo.error.codigo).toBe('ciclo_no_cerrado');
  });
});

describe('permisos del cierre', () => {
  let sinCostos: ClienteApi;
  let sinPermiso: ClienteApi;

  beforeAll(async () => {
    const cuenta = escenario.cuenta;
    const nuevo = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, cuenta, { nombres, apellidos: 'Cierre', permisos });
    sinCostos = await nuevo('Sincostos', ['cultivos.ciclos.ver', 'cultivos.ciclos.cerrar', 'cultivos.ciclos.reabrir']);
    const usuarioId = (await sinCostos.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [escenario.localidadId] });
    await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
    sinPermiso = await nuevo('Sinpermiso', ['cultivos.ciclos.ver', 'cultivos.costos.ver']);
  });

  it('sin costos.ver se cierra y se reabre sin ver montos, y el detalle del cierre es 403', async () => {
    const ciclo = await cicloConCosto();
    await cosechar(ciclo.cicloId);

    const cierre = await cerrar(ciclo.cicloId, {}, sinCostos);
    const detalle = await sinCostos.get(`${RUTA_DE_CICLOS}/${ciclo.cicloId}/cierre`);
    const reapertura = await reabrir(ciclo.cicloId, 'Prueba', sinCostos);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre).toMatchObject({ costoReal: null, diferencia: null, ajustado: null });
    expect(detalle.estado).toBe(403);
    expect(detalle.cuerpo.error.codigo).toBe('sin_permiso_de_costos');
    expect(reapertura.cuerpo.cierre).toMatchObject({ estado: 'revertido', diferencia: null });
  });

  it('sin cultivos.ciclos.cerrar o .reabrir las rutas son 403', async () => {
    const id = crypto.randomUUID();

    expect((await cerrar(id, {}, sinPermiso)).estado).toBe(403);
    expect((await reabrir(id, 'x', sinPermiso)).estado).toBe(403);
  });
});
