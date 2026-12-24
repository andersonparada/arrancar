/**
 * Lo registrado tarde que la apertura cancelada deja por armar (CT-ORI-i) no nombra lo que ya se anuló, sea una compra
 * o un comprobante de Caja chica (CT-ORI-h2). Las pruebas van en orden.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { bd } from '../modulos/core/base-datos/conexion.js';
import { UnidadDeTrabajoPostgres } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { tardiasAnuladas } from '../modulos/contabilidad/infraestructura/persistencia/registradas-tarde.sql.js';
import { operadorDe } from './planilla-provisiones.soporte.js';
import { EscenarioDeComprobantes, RUTA_DE_CAJA_CHICA } from './soporte/caja-chica-comprobantes.js';
import { MODULOS_DE_CAJA_CHICA } from './soporte/caja-chica-fondos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { enlazarRol, iniciarContabilidad, RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const EMPRESA_DESDE = '2026-08-01';
const entorno = usarEntornoApi();
let e: EscenarioDeComprobantes;
let vales: string[];

const exigir = (respuesta: { estado: number; cuerpo: any }, estado = 200): any => {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(estado);
  return respuesta.cuerpo;
};
const carga = (parte: string) => `/api/empresas/${e.caja.cuenta.empresaId}/carga-inicial${parte}`;

const modulosDeLoTardio = async () =>
  new UnidadDeTrabajoPostgres(bd).ejecutar(await operadorDe(e.caja.cuenta), async () =>
    (await tardiasAnuladas()).map(({ moduloQueInforma }) => moduloQueInforma),
  );

beforeAll(async () => {
  e = await EscenarioDeComprobantes.preparar(entorno, 'tardiasanuladas', [...MODULOS_DE_CAJA_CHICA, 'contabilidad']);
  await fijarElInicioDeLaEmpresa(e.caja.cuenta, EMPRESA_DESDE);
  const fondoId = (await e.abrirFondo('Fondo de la finca', { monto: '9000.00' })).id;
  await comoPropietario('update caja_chica.fondos set fecha_de_apertura = $2 where empresa_id = $1', [
    e.caja.cuenta.empresaId,
    EMPRESA_DESDE,
  ]);
  exigir(await e.propietario().post(carga('/cerrar'), { motivo: 'Lista' }));
  await iniciarContabilidad(e.libro, '2026-09-01', 'posterior');
  for (const [rol, codigo, llave] of [
    ['cuenta_bancaria', '1.4', e.caja.cuentaBancariaId],
    ['caja_chica', '1.5', null],
    ['documentos_por_asignar', '1.6', null],
    ['puente_de_apertura', '1.7', null],
    ['apertura_por_regularizar', '1.8', null],
  ] as const) {
    const cuentaId = await crearCuentaDeDetalle(e.propietario(), { codigo, nombre: `Cuenta de ${rol}` });
    await enlazarRol(e.libro, { rol, llave, cuentaId });
  }
  exigir(await e.propietario().post('/api/contabilidad/inicio/aperturas', {}));
  vales = [];
  for (const fecha of ['2026-08-20', '2026-08-21'])
    vales.push(exigir(await e.registrarVale(fondoId, { fecha }), 201).comprobantes[0].id);
  exigir(await e.propietario().post(`${RUTA_DE_HECHOS}/reprocesar`, {}));
  exigir(await e.propietario().post(carga('/reabrir'), { motivo: 'Corregir' }));
});

describe('dos vales registrados tarde, con la apertura cancelada', () => {
  it('los dos quedan por armar en Caja chica', async () => {
    expect(await modulosDeLoTardio()).toEqual(['caja-chica', 'caja-chica']);
  });

  it('anulado uno, solo queda el otro', async () => {
    const ruta = `${RUTA_DE_CAJA_CHICA}/comprobantes/${vales[0]}/anular`;
    exigir(await e.propietario().post(ruta, { motivo: 'El gasto no se hizo' }));

    expect(await modulosDeLoTardio()).toEqual(['caja-chica']);
  });
});
