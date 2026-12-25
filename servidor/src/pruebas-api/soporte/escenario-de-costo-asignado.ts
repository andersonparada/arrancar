import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { RUTA_DE_CICLOS, cuerpoDeCiclo } from './escenario-de-ciclos.js';
import { RUTA_DE_PARCELAS, cuerpoDeMedicion, cuerpoDeParcela } from './escenario-de-parcelas.js';
import {
  RUTA_DE_ASIGNACIONES,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './escenario-de-asignaciones.js';
import { configurarEmpresa } from './escenario-de-documentos.js';
import { RUTA_DE_HECHOS } from './escenario-de-hechos-api.js';
import { RUTA_DE_INICIO } from './escenario-de-apertura-api.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './contabilidad-de-modulos.js';
import { comoPropietario } from './consultas-de-propietario.js';

/** Los códigos de las cuentas de la prueba: cada rol del costo asignado tiene la suya para leer el asiento por código. */
export const CODIGOS = {
  enProceso: '1.1',
  proveedores: '1.2',
  banco: '1.3',
  transitoria: '1.4',
  ivaNoAcreditable: '1.5',
  gastoDelConcepto: '2.1',
  gastoDelSegundoConcepto: '2.2',
  conceptoBancario: '2.3',
  puente: '1.6',
  retenciones: '1.7',
  otrosIngresos: '9.1',
} as const;

export interface EscenarioDeCostoAsignado {
  base: EscenarioDeAsignaciones;
  segundoConceptoId: string;
  /** Una cuenta bancaria con el saldo inicial a principios de 2025 (la de `base` empieza en 2026). */
  cuentaBancariaId: string;
  frijolId: string;
  cuentas: Record<keyof typeof CODIGOS, string>;
}

let contador = 0;

async function cuentaBancariaDe2025(propietario: ClienteApi): Promise<string> {
  const banco = await propietario.post('/api/bancos/bancos', {
    nombre: 'Banco 2025',
    observaciones: null,
    activo: true,
  });
  const cuenta = await propietario.post('/api/bancos/cuentas-bancarias', {
    ...{ nombre: 'Cuenta 2025', bancoId: banco.cuerpo.id, numero: 'CA-2025', tipo: 'monetaria' },
    ...{ observaciones: null, activo: true },
  });
  expect(cuenta.estado, JSON.stringify(cuenta.cuerpo)).toBe(201);
  const saldo = await propietario.post('/api/bancos/saldos-iniciales', {
    ...{ cuentaBancariaId: cuenta.cuerpo.id, tipo: 'credito', fecha: '2025-01-01', monto: '5000.00' },
    ...{ referencia: null, observaciones: null },
  });
  expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);
  return cuenta.cuerpo.id as string;
}

/** Una cuenta con Cultivos, Libro de compras, Bancos y Contabilidad (sin iniciar); el régimen deja el IVA sin acreditar. */
export async function armarEscenarioDeCostoAsignado(
  entorno: EntornoApi,
  usuario: string,
): Promise<EscenarioDeCostoAsignado> {
  const base = await armarEscenarioDeAsignaciones(entorno, usuario, ['bancos', 'contabilidad']);
  await configurarEmpresa(base.siembras.cuenta, {
    regimenIva: 'pequeno_contribuyente',
    agenteDeRetencionIva: 'ninguno',
  });
  const propietario = propietarioDe(base);
  const concepto = await propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Abonos', tipoPorOmision: 'bien', esProductoAgropecuario: false, esActivoFijo: false },
    activo: true,
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  const frijol = await propietario.post('/api/cultivos/cultivos', {
    ...{ activo: true, nombre: 'Frijol', clase: 'anual', diasDeCiclo: 90 },
  });
  expect(frijol.estado, JSON.stringify(frijol.cuerpo)).toBe(201);
  return {
    base,
    cuentaBancariaId: await cuentaBancariaDe2025(propietario),
    segundoConceptoId: concepto.cuerpo.id as string,
    frijolId: frijol.cuerpo.id as string,
    cuentas: {} as EscenarioDeCostoAsignado['cuentas'],
  };
}

interface EnlaceDeRol {
  rol: string;
  llave: string | null;
  cuentaId: string;
}

const enlazar = async (e: EscenarioDeCostoAsignado, { rol, llave, cuentaId }: EnlaceDeRol) => {
  const respuesta = await propietarioDe(e.base).put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, `${rol}: ${JSON.stringify(respuesta.cuerpo)}`).toBe(200);
};

/** Inicia la contabilidad en `fecha`, crea las cuentas y enlaza todo menos el cultivo de frijol (lo enlaza la prueba). */
export async function iniciarContabilidadDeCostoAsignado(
  e: EscenarioDeCostoAsignado,
  fechas: { empresa: string; contabilidad: string },
): Promise<void> {
  const { siembras } = e.base;
  const propietario = propietarioDe(e.base);
  await quitarElSaldoDe2026(e);
  await fijarElInicioDeLaEmpresa(siembras.cuenta, fechas.empresa);
  const carga = await propietario.post(`/api/empresas/${siembras.cuenta.empresaId}/carga-inicial/cerrar`, {
    motivo: 'Prueba',
  });
  expect(carga.estado, JSON.stringify(carga.cuerpo)).toBe(200);
  const inicio = await propietario.put(RUTA_DE_INICIO, {
    fecha: fechas.contabilidad,
    caso: fechas.contabilidad === fechas.empresa ? 'desde_la_carga' : 'posterior',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  for (const [codigo, nombre, tipo, naturaleza] of [
    ['1', 'Activo', 'balance', 'deudora'],
    ['2', 'Gastos', 'resultados', 'deudora'],
    ['9', 'Ingresos', 'resultados', 'acreedora'],
  ]) {
    const raiz = { codigo, nombre, tipo, naturaleza, esDeDetalle: false };
    expect((await propietario.post('/api/contabilidad/cuentas', raiz)).estado).toBe(201);
  }
  for (const [clave, codigo] of Object.entries(CODIGOS)) {
    const resultados = codigo.startsWith('2') || codigo.startsWith('9');
    const naturaleza =
      codigo.startsWith('9') || codigo === CODIGOS.proveedores || codigo === CODIGOS.retenciones
        ? 'acreedora'
        : 'deudora';
    const id = await crearCuentaDeDetalle(propietario, { codigo, nombre: clave, resultados, naturaleza });
    e.cuentas[clave as keyof typeof CODIGOS] = id;
  }
  await enlazarTodo(e);
  const armadas = await propietario.post(`${RUTA_DE_INICIO}/aperturas`, null);
  expect(armadas.estado, JSON.stringify(armadas.cuerpo)).toBe(200);
}

async function enlazarTodo(e: EscenarioDeCostoAsignado): Promise<void> {
  const { cuentas, base } = e;
  const { documentos, siembras } = base;
  await enlazar(e, { rol: 'proveedores', llave: null, cuentaId: cuentas.proveedores });
  await enlazar(e, { rol: 'gasto_por_concepto', llave: documentos.conceptoId, cuentaId: cuentas.gastoDelConcepto });
  await enlazar(e, { rol: 'cultivos_en_proceso', llave: siembras.anualId, cuentaId: cuentas.enProceso });
  await enlazar(e, { rol: 'otros_ingresos', llave: null, cuentaId: cuentas.otrosIngresos });
  await enlazar(e, { rol: 'apertura_por_regularizar', llave: null, cuentaId: cuentas.transitoria });
  await enlazar(e, { rol: 'iva_no_acreditable', llave: null, cuentaId: cuentas.ivaNoAcreditable });
  await enlazar(e, { rol: 'concepto_bancario', llave: base.conceptoBancarioId, cuentaId: cuentas.conceptoBancario });
  await enlazar(e, { rol: 'puente_de_apertura', llave: null, cuentaId: cuentas.puente });
  await enlazar(e, { rol: 'retenciones_de_apertura', llave: null, cuentaId: cuentas.retenciones });
  await enlazar(e, { rol: 'cuenta_bancaria', llave: e.cuentaBancariaId, cuentaId: cuentas.banco });
}

/** Enlaza el cultivo de frijol a «en proceso» y vuelve a procesar lo que esperaba. */
export async function enlazarFrijol(e: EscenarioDeCostoAsignado): Promise<void> {
  await enlazar(e, { rol: 'cultivos_en_proceso', llave: e.frijolId, cuentaId: e.cuentas.enProceso });
  const reproceso = await propietarioDe(e.base).post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  expect(reproceso.estado, JSON.stringify(reproceso.cuerpo)).toBe(200);
}

/** Un ciclo de maíz (o de frijol) con la siembra planeada antes de las fechas de la prueba. */
export async function nuevoCicloDeCosto(e: EscenarioDeCostoAsignado, cultivo: 'maiz' | 'frijol' = 'maiz') {
  contador += 1;
  const { siembras } = e.base;
  const parcelaId = await parcelaDe2025(e, `CA-${contador}`);
  const cuerpo = cuerpoDeCiclo(siembras, parcelaId, {
    ...{ codigo: `CAS-${contador}`, fechaDeSiembraPlaneada: '2025-10-01' },
    ...(cultivo === 'frijol' ? { cultivoId: e.frijolId } : {}),
  });
  const creado = await propietarioDe(e.base).post(RUTA_DE_CICLOS, cuerpo);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** Registra una factura de Q1,120.00 (Q1,000.00 de base y Q120.00 de IVA sin acreditar) con la fecha dada. */
export const facturaDe = (e: EscenarioDeCostoAsignado, fecha: string, conceptoId?: string) =>
  registrarFactura(e.base, {
    ...{ fechaEmision: fecha, fechaRecepcion: fecha },
    ...(conceptoId ? { lineas: [{ conceptoId, total: '1120.00' }] } : {}),
  });

/** Una nota de débito de Bancos de Q500.00 con la fecha dada. */
export async function notaDe(e: EscenarioDeCostoAsignado, fecha: string): Promise<string> {
  const creada = await propietarioDe(e.base).post('/api/bancos/notas', {
    ...{ tipo: 'debito', fecha, monto: '500.00', referencia: 'Flete', beneficiario: 'Transportista' },
    ...{ observaciones: null, cuentaBancariaId: e.cuentaBancariaId, conceptoId: e.base.conceptoBancarioId },
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** Asigna todo el origen a un ciclo y devuelve la asignación (con sus avisos). */
export async function asignarConAvisos(
  e: EscenarioDeCostoAsignado,
  datos: { origen: 'linea_de_compra' | 'movimiento_bancario'; origenId: string; cicloId: string; monto: string },
): Promise<{ id: string; avisos: Array<{ codigo: string; mensaje: string }> }> {
  const creada = await propietarioDe(e.base).post(RUTA_DE_ASIGNACIONES, cuerpoDeAsignacion(e.base, datos));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo;
}

/** Asigna todo el origen a un ciclo y devuelve el id de la asignación. */
export async function asignar(
  e: EscenarioDeCostoAsignado,
  datos: Parameters<typeof asignarConAvisos>[1],
): Promise<string> {
  return (await asignarConAvisos(e, datos)).id;
}

/** Enlaza el segundo concepto de gasto (el que la prueba deja sin enlace para que una compra espere). */
export const enlazarSegundoConcepto = (e: EscenarioDeCostoAsignado) =>
  enlazar(e, { rol: 'gasto_por_concepto', llave: e.segundoConceptoId, cuentaId: e.cuentas.gastoDelSegundoConcepto });

/** La cuenta bancaria del escenario base empieza en 2026: se le quita el saldo para poder iniciar la contabilidad antes. */
async function quitarElSaldoDe2026(e: EscenarioDeCostoAsignado): Promise<void> {
  const [saldo] = await comoPropietario<{ id: string }>(
    'select id from bancos.movimientos where cuenta_bancaria_id = $1 and saldo_inicial',
    [e.base.cuentaBancariaId],
  );
  const quitado = await propietarioDe(e.base).delete(`/api/bancos/saldos-iniciales/global/${saldo!.id}`, {
    motivo: 'La prueba inicia la contabilidad en 2025',
  });
  expect(quitado.estado, JSON.stringify(quitado.cuerpo)).toBeLessThan(300);
}

/** Una parcela de cultivo anual con el uso desde principios de 2025 (la de `crearParcelaSembrable` empieza en 2026). */
async function parcelaDe2025(e: EscenarioDeCostoAsignado, codigo: string): Promise<string> {
  const { localidadId, tipoId } = e.base.siembras;
  const propietario = propietarioDe(e.base);
  const creada = await propietario.post(
    RUTA_DE_PARCELAS,
    cuerpoDeParcela({ localidadId, tipoId }, { codigo, nombre: codigo }),
  );
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const id = creada.cuerpo.id as string;
  const medida = await propietario.post(
    `${RUTA_DE_PARCELAS}/${id}/mediciones`,
    cuerpoDeMedicion({ cantidadOriginal: '2', cantidadUtil: '1', vigenteDesde: '2025-01-01' }),
  );
  expect(medida.estado, JSON.stringify(medida.cuerpo)).toBe(201);
  const uso = await propietario.post(`${RUTA_DE_PARCELAS}/${id}/usos`, { uso: 'cultivo_anual', desde: '2025-01-01' });
  expect(uso.estado, JSON.stringify(uso.cuerpo)).toBe(201);
  return id;
}
