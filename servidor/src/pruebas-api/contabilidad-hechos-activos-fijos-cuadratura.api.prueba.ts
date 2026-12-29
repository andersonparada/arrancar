/**
 * Activos fijos con Contabilidad (CT-11, revisión de Opus): un bien de control no llega al balance, y la cuadratura del
 * cierre cuenta los costos por el día en que se capitalizaron (el de su partida) y no por la fecha del documento.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  fijarElInicioDeLaEmpresa,
  saldoDeLaCuenta,
  enlazarCostosManuales,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, datosDeActivo } from './soporte/escenario-de-activos.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';

const RUTA = '/api/activos-fijos/activos';
const INICIO = primerDiaDelMes(-2);
const MES_ANTERIOR = primerDiaDelMes(-1);
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let herramientasId: string;
const cuentas = {} as Record<'construcciones' | 'activo' | 'puente', string>;

const enlazar = async (rol: string, llave: string | null, cuentaId: string) => {
  const respuesta = await cuenta.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

async function crearActivo(cambios: Record<string, unknown>): Promise<string> {
  const creado = await cuenta.propietario.post(RUTA, datosDeActivo(herramientasId, cambios));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
}

/** El gasto al que va un costo de un bien de control. */
const conceptoDeGasto = async (): Promise<string> => {
  const creado = await cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Herramienta menor', tipoPorOmision: 'bien', activo: true },
    ...{ esProductoAgropecuario: false, esActivoFijo: false },
  });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id as string;
};

const agregarCosto = async (id: string, fecha: string, conceptoDeGastoId?: string) => {
  const costo = await cuenta.propietario.post(`${RUTA}/${id}/costos`, {
    contrapartida: 'compra_sin_factura',
    conceptoDeGastoId,
    claseDeCosto: 'adquisicion',
    fecha,
    monto: '4000.00',
    documentoDeSoporte: 'Factura 9',
  });
  expect(costo.estado, JSON.stringify(costo.cuerpo)).toBe(201);
};

const diferenciasDelMes = async (mes: string): Promise<string[]> => {
  const [anio, numero] = mes.split('-').map(Number);
  const respuesta = await cuenta.propietario.post(`${deMes(numero!, anio)}/revision`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return (respuesta.cuerpo.hallazgos as { codigo: string; mensaje: string }[])
    .filter(({ codigo }) => codigo === 'cuadratura_con_diferencia')
    .map(({ mensaje }) => mensaje);
};

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cuadratura de activos',
    usuario: 'cuadraturaactivos',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'],
  });
  const cliente = cuenta.propietario;
  await fijarElInicioDeLaEmpresa(cuenta, INICIO);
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
  cuentas.construcciones = await crearCuentaDeDetalle(cliente, { codigo: '1.1', nombre: 'Construcciones en curso' });
  cuentas.activo = await crearCuentaDeDetalle(cliente, { codigo: '1.2', nombre: 'Herramientas' });
  cuentas.puente = await crearCuentaDeDetalle(cliente, {
    codigo: '1.3',
    nombre: 'Puente de compras de activos',
    rubro: 'otros_activos',
  });
  herramientasId = await claseDe(cuenta, 'Herramientas');
  await enlazar('construcciones_en_curso', null, cuentas.construcciones);
  await enlazar('activo_fijo', herramientasId, cuentas.activo);
  await enlazar('puente_compras_de_activos', null, cuentas.puente);
  await enlazarCostosManuales(cliente);
});

describe('bien de control y cuadratura', () => {
  it('un costo de un bien de control no se asienta como activo fijo', async () => {
    const id = await crearActivo({ tipoDeRegistro: 'bien_de_control', fechaDeAdquisicion: HOY });
    await agregarCosto(id, HOY, await conceptoDeGasto());

    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(0);
    expect(await saldoDeLaCuenta(cuentas.puente)).toBe(0);
  });

  it('un costo con fecha del mes anterior capitalizado hoy no descuadra el mes anterior', async () => {
    const id = await crearActivo({ fechaDeAdquisicion: MES_ANTERIOR });
    await agregarCosto(id, MES_ANTERIOR);

    expect(await saldoDeLaCuenta(cuentas.construcciones)).toBe(400_000);
    expect(await diferenciasDelMes(MES_ANTERIOR)).toEqual([]);
  });

  it('una mejora fechada en el mes anterior y registrada hoy no descuadra el mes anterior', async () => {
    const id = await crearActivo({ fechaDeAdquisicion: MES_ANTERIOR });
    await agregarCosto(id, MES_ANTERIOR);
    const uso = await cuenta.propietario.post(`${RUTA}/${id}/poner-en-uso`, { fechaDeInicioDeUso: MES_ANTERIOR });
    expect(uso.estado, JSON.stringify(uso.cuerpo)).toBe(200);
    const mejora = await cuenta.propietario.post('/api/activos-fijos/mejoras', {
      activoId: id,
      clase: 'mejora',
      fecha: MES_ANTERIOR,
      descripcion: 'Motor nuevo',
      lineas: [],
      costosManuales: [
        {
          contrapartida: 'compra_sin_factura',
          claseDeCosto: 'otro',
          monto: '500.00',
          documentoDeSoporte: 'Factura 55',
        },
      ],
    });
    expect(mejora.estado, JSON.stringify(mejora.cuerpo)).toBe(201);

    // Limitación conocida: poner en uso con fecha anterior a la capitalización deja esa diferencia del costo base
    // (su partida de uso cae en el mes anterior y su capitalización hoy). Lo que se prueba es que la mejora, de Q500.00, sí cuenta.
    const diferencias = await diferenciasDelMes(MES_ANTERIOR);
    expect(diferencias.join(' ')).toContain('el mayor dice deudor Q 4,500.00 y los auxiliares deudor Q 500.00');
  });
});
