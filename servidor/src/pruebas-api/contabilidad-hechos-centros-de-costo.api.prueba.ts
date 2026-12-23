/**
 * El gasto conserva su centro de costo en la partida automática (CT-LOC): la depreciación de dos activos de la misma
 * clase en localidades distintas deja una línea de gasto por localidad, no una sola con la suma.
 */
import { expect, it } from 'vitest';
import {
  crearCuentaDeDetalle,
  enlazarCostosManuales,
  fijarElInicioDeLaEmpresa,
} from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe, crearUbicaciones, datosDeActivo } from './soporte/escenario-de-activos.js';
import { consultar, HOY } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const ACTIVOS = '/api/activos-fijos/activos';
/** El primer día del mes de hoy: el activo se usa el mes entero y su cuota no se prorratea. */
const INICIO = `${HOY.slice(0, 7)}-01`;
const entorno = usarEntornoApi();

async function crearOtraLocalidad(cuenta: CuentaDePrueba): Promise<string> {
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const respuesta = await cuenta.propietario.post('/api/empresas/localidades', {
    ...{ codigo: 'BODEGA', nombre: 'Bodega central', tipoId: tipos[0]!.id, activo: true },
    ...{ codigoEstablecimientoSat: null, nombreComercialSat: null, departamentoCodigo: null },
    ...{ municipioCodigo: null, direccion: null },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Inicia Contabilidad y enlaza lo que usan los costos, la puesta en uso y la depreciación de una clase. */
async function prepararContabilidad(cuenta: CuentaDePrueba, claseId: string): Promise<void> {
  const cliente = cuenta.propietario;
  await fijarElInicioDeLaEmpresa(cuenta, INICIO);
  const inicio = await cliente.put('/api/contabilidad/inicio', {
    ...{ fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const padre = { esDeDetalle: false, naturaleza: 'deudora' };
  await cliente.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Activo', ...padre, tipo: 'balance' });
  await cliente.post('/api/contabilidad/cuentas', { codigo: '2', nombre: 'Gastos', ...padre, tipo: 'resultados' });
  const enlaces = [
    ['construcciones_en_curso', null, '1.1', false],
    ['activo_fijo', claseId, '1.2', false],
    ['depreciacion_acumulada', claseId, '1.3', false],
    ['gasto_de_depreciacion', claseId, '2.1', true],
  ] as const;
  for (const [rol, llave, codigo, resultados] of enlaces) {
    const cuentaId = await crearCuentaDeDetalle(cliente, { codigo, nombre: rol, resultados });
    const respuesta = await cliente.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  }
  await enlazarCostosManuales(cliente);
}

async function activoEnUso(cuenta: CuentaDePrueba, datos: ReturnType<typeof datosDeActivo>, monto: string) {
  const creado = await cuenta.propietario.post(ACTIVOS, datos);
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const ruta = `${ACTIVOS}/${creado.cuerpo.id as string}`;
  const costo = await cuenta.propietario.post(`${ruta}/costos`, {
    ...{ contrapartida: 'compra_sin_factura', claseDeCosto: 'adquisicion', documentoDeSoporte: 'Escritura 15' },
    ...{ fecha: INICIO, monto },
  });
  expect(costo.estado, JSON.stringify(costo.cuerpo)).toBe(201);
  const uso = await cuenta.propietario.post(`${ruta}/poner-en-uso`, { fechaDeInicioDeUso: INICIO });
  expect(uso.estado, JSON.stringify(uso.cuerpo)).toBe(200);
}

it('Q600 de una localidad y Q400 de otra en la misma cuenta quedan en dos líneas', async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Centros de costo',
    usuario: 'centrosdecosto',
    modulos: ['terceros', 'libro-de-compras', 'activos-fijos', 'contabilidad'],
  });
  const claseId = await claseDe(cuenta, 'Vehículos');
  await prepararContabilidad(cuenta, claseId);
  const { localidadId, departamentoId } = await crearUbicaciones(cuenta);
  const otraLocalidadId = await crearOtraLocalidad(cuenta);
  const enFinca = { fechaDeAdquisicion: INICIO, localidadId, departamentoId };
  await activoEnUso(cuenta, datosDeActivo(claseId, enFinca), '36000.00');
  const enBodega = { fechaDeAdquisicion: INICIO, localidadId: otraLocalidadId };
  await activoEnUso(cuenta, datosDeActivo(claseId, enBodega), '24000.00');

  const cierre = await cuenta.propietario.post(`/api/activos-fijos/depreciacion/${INICIO}/cerrar`, {});
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

  const gasto = await consultar<{ localidad_id: string; departamento_id: string | null; debe: string }>(
    `select l.localidad_id, l.departamento_id, l.debe::text
       from contabilidad.lineas_de_partida l join contabilidad.partidas p on p.id = l.partida_id
      where p.origen_modulo = 'activos-fijos.cierres' and l.debe > 0 order by l.debe desc`,
  );
  expect(gasto).toEqual([
    { localidad_id: localidadId, departamento_id: departamentoId, debe: '600.00' },
    { localidad_id: otraLocalidadId, departamento_id: null, debe: '400.00' },
  ]);
});
