/**
 * Activos fijos con Contabilidad (CT-11, revisión de Opus): el costo de una línea del libro de compras usada en una
 * mejora cuenta, en la cuadratura, por la fecha de la mejora (la de su partida) y no por la de la factura.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  enlazarCostosManuales,
  enlazarLoDelLibro,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import {
  asignacionNueva,
  capitalizar,
  lineaDeActivo,
  prepararBandeja,
  registrarDocumento,
  type EscenarioDeBandeja,
} from './soporte/escenario-de-bandeja-de-activos.js';
import { HOY, instalarDestinoFalso, primerDiaDelMes } from './soporte/escenario-de-documentos.js';

const RUTA = '/api/activos-fijos/activos';
const INICIO = primerDiaDelMes(-3);
const MES_ANTERIOR = primerDiaDelMes(-1);
const entorno = usarEntornoApi();
let e: EscenarioDeBandeja;

const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
  const respuesta = await e.cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const diferenciasDelMes = async (mes: string): Promise<string[]> => {
  const [anio, numero] = mes.split('-').map(Number);
  const respuesta = await e.cuenta.propietario.post(`${deMes(numero!, anio)}/revision`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo.hallazgos as { codigo: string; mensaje: string }[])
    .filter(({ codigo }) => codigo === 'cuadratura_con_diferencia')
    .map(({ mensaje }) => mensaje);
};

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararBandeja(entorno, 'cuadraturamejoras', ['contabilidad']);
  const cliente = e.cuenta.propietario;
  await fijarElInicioDeLaEmpresa(e.cuenta, INICIO);
  const inicio = await cliente.put('/api/contabilidad/inicio', {
    fecha: INICIO,
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await cliente.post('/api/contabilidad/cuentas', {
    codigo: '1',
    nombre: 'Activo',
    esDeDetalle: false,
    naturaleza: 'deudora',
    tipo: 'balance',
  });
  const construcciones = await crearCuentaDeDetalle(cliente, { codigo: '1.1', nombre: 'Construcciones en curso' });
  const activo = await crearCuentaDeDetalle(cliente, { codigo: '1.2', nombre: 'Vehículos' });
  const puente = await crearCuentaDeDetalle(cliente, {
    codigo: '1.3',
    nombre: 'Puente de compras de activos',
    rubro: 'otros_activos',
  });
  await enlazar('construcciones_en_curso', null, construcciones);
  await enlazar('activo_fijo', e.claseVehiculosId, activo);
  await enlazar('puente_compras_de_activos', null, puente);
  await enlazarCostosManuales(cliente);
  await enlazarLoDelLibro(cliente);
});

describe('mejora con una línea del libro de otro mes', () => {
  it('cuenta el costo por la fecha de la mejora y no por la de la factura', async () => {
    const base = await registrarDocumento(e, { fechaEmision: MES_ANTERIOR });
    const creado = await capitalizar(e, [asignacionNueva(e, { lineaId: base.lineaIds[0]!, monto: '1000.00' })]);
    const id = creado.cuerpo.activos[0].id as string;
    const uso = await e.cuenta.propietario.post(`${RUTA}/${id}/poner-en-uso`, { fechaDeInicioDeUso: HOY });
    expect(uso.estado, JSON.stringify(uso.cuerpo)).toBe(200);
    const factura = await registrarDocumento(e, {
      fechaEmision: MES_ANTERIOR,
      lineas: [lineaDeActivo(e)],
    });
    const mejora = await e.cuenta.propietario.post('/api/activos-fijos/mejoras', {
      activoId: id,
      clase: 'mejora',
      fecha: HOY,
      descripcion: 'Motor nuevo',
      lineas: [{ lineaId: factura.lineaIds[0], monto: '1000.00' }],
      costosManuales: [],
    });
    expect(mejora.estado, JSON.stringify(mejora.cuerpo)).toBe(201);

    expect(await diferenciasDelMes(MES_ANTERIOR)).toEqual([]);
    expect(await diferenciasDelMes(HOY)).toEqual([]);
  });
});
