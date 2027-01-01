/**
 * Ayudantes de las partidas de Cultivos que pasan por Inventarios y Activos fijos (CU-CT-b): una empresa con las cuentas
 * enlazadas (sin «construcciones en curso»), un insumo con existencia y sus ciclos.
 */
import { expect } from 'vitest';
import { crearArticuloDe, crearReferencias } from '../cultivos.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './contabilidad-de-modulos.js';
import type { EntornoApi } from './entorno-api.js';
import {
  RUTA_DE_CICLOS,
  RUTA_DE_PLANTACIONES,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
} from './escenario-de-ciclos.js';
import { crearBodega, entrada } from './escenario-de-kardex.js';

export async function armarProduccionContable(entorno: EntornoApi, sufijo: string, otros: string[] = []) {
  const e = await armarEscenarioDeSiembras(entorno, sufijo, ['activos-fijos', 'contabilidad', ...otros]);
  const propietario = e.cuenta.propietario;
  let contador = 0;
  const cuentas = {} as Record<'enProceso' | 'formacion' | 'materia' | 'producto' | 'activo', string>;

  const enlazar = async (rol: string, cuentaId: string, llave: string | null = null) => {
    const respuesta = await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
    expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
  };

  async function cuentaDeInventario(codigo: string, nombre: string): Promise<string> {
    const respuesta = await propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo, nombre, esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
      ...{ rubro: 'inventarios', claseDeFlujo: 'operacion' },
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo.id as string;
  }

  async function prepararContabilidad(): Promise<void> {
    await fijarElInicioDeLaEmpresa(e.cuenta, '2026-01-01');
    const inicio = await propietario.put('/api/contabilidad/inicio', {
      ...{ fecha: '2026-01-01', caso: 'desde_la_carga', mascara: '9.9.99.99' },
    });
    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    await propietario.post('/api/contabilidad/cuentas', {
      ...{ codigo: '1', nombre: 'Activo', esDeDetalle: false, naturaleza: 'deudora', tipo: 'balance' },
    });
    cuentas.enProceso = await crearCuentaDeDetalle(propietario, { codigo: '1.1', nombre: 'En proceso' });
    cuentas.formacion = await crearCuentaDeDetalle(propietario, { codigo: '1.2', nombre: 'En formación' });
    cuentas.materia = await cuentaDeInventario('1.3', 'Materia prima');
    cuentas.producto = await cuentaDeInventario('1.4', 'Producto terminado');
    cuentas.activo = await crearCuentaDeDetalle(propietario, { codigo: '1.5', nombre: 'Plantaciones' });
    await enlazar('cultivos_en_proceso', cuentas.enProceso);
    await enlazar('plantaciones_en_formacion', cuentas.formacion);
    await enlazar('inventario', cuentas.materia, 'materia_prima');
    await enlazar('inventario', cuentas.producto, 'producto_terminado');
    await enlazar('activo_fijo', cuentas.activo);
  }

  async function nuevoCiclo(cambios: Record<string, unknown> = {}): Promise<string> {
    const desde = cambios.fechaDeSiembraPlaneada as string | undefined;
    const datos = { codigo: `CP-${(contador += 1)}`, uso: 'cultivo_anual' as const, desde };
    const parcelaId = await crearParcelaSembrable(e, datos);
    const base = { codigo: `CP-${contador}`, produccionEsperada: '36000' };
    const cuerpo = cuerpoDeCiclo(e, parcelaId, { ...base, ...cambios });
    const creado = await propietario.post(RUTA_DE_CICLOS, cuerpo);
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    return creado.cuerpo.id as string;
  }

  /** Q20.00 de insumos: 10 de las unidades que costaron Q2.00 cada una. */
  async function aplicar(cicloId: string, fecha = '2026-05-10'): Promise<string> {
    const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
      ...{ cicloId, fecha, bodegaId, rubroId },
      renglones: [{ articuloId: insumoId, cantidad: '10' }],
    });
    expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
    return aplicada.cuerpo.id as string;
  }

  const anular = async (ruta: string) => {
    const respuesta = await propietario.post(`${ruta}/anular`, { motivo: 'Se anotó dos veces' });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  };

  const saldos = () => Promise.all(Object.values(cuentas).map(saldoDeLaCuenta));

  const hechosConErrorDeActivos = () =>
    comoPropietario<{ nombre: string; error_codigo: string | null }>(
      `select nombre, error_codigo from contabilidad.hechos
        where empresa_id = $1 and nombre like 'activos-fijos.%' and estado = 'con_error'`,
      [e.cuenta.empresaId],
    );

  /** Una plantación de media manzana con Q20.00 de insumos en su formación. */
  async function plantacionConCosto(codigo: string): Promise<string> {
    const parcelaId = await crearParcelaSembrable(e, { codigo: `CP-${codigo}`, uso: 'cultivo_permanente' });
    const creada = await propietario.post(RUTA_DE_PLANTACIONES, {
      ...{ codigo, localidadId: e.localidadId, cultivoId: e.permanenteId },
      ...{ fechaDeSiembra: '2026-03-01', plantas: 100 },
      parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
    });
    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    await aplicar(creada.cuerpo.cicloDeFormacionId as string);
    return `${RUTA_DE_PLANTACIONES}/${creada.cuerpo.id as string}`;
  }

  const hechosDe = (nombre: string) =>
    comoPropietario<{ estado: string; error_codigo: string | null }>(
      `select estado, error_codigo from contabilidad.hechos where empresa_id = $1 and nombre = $2 order by procesado_en`,
      [e.cuenta.empresaId, nombre],
    );

  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  await prepararContabilidad();
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const maizId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '1000', costoTotal: '2000.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  const rubroId = rubro.cuerpo.id as string;
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);

  return {
    ...{ e, propietario, cuentas, bodegaId, insumoId, maizId, enlazar, nuevoCiclo, aplicar, anular, saldos },
    ...{ hechosDe, hechosConErrorDeActivos, plantacionConCosto, referencias, rubroId },
  };
}
