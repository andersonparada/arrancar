/** PL-MES-1, prueba 1 del diseño: entregar, deshacer, entregar y deshacer un anticipo deja la contabilidad en cero. */
import { beforeAll, describe, expect, it } from 'vitest';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_RETIROS, fijarTopeDeRetiros, fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { crearCuentaDeDetalle, partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let de: ContabilidadDePlanilla;

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await de.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

beforeAll(async () => {
  de = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Deshacer en contabilidad',
    usuario: 'propietariodeshacerconta',
  });
  const efectivo = await crearCuentaDeDetalle(de.cuenta.propietario, {
    codigo: '1.8',
    nombre: 'Efectivo de planilla',
  });
  await de.enlazar('efectivo_para_planilla', null, efectivo);
  await fijarTopeDeRetiros(entorno, de.cuenta.empresaId, 'sin_tope');
  for (const clave of ['planilla.anticipos.separacion_de_funciones', 'planilla.retiros.separacion_de_funciones']) {
    await fijarVariableDePlanilla(entorno, de.cuenta.empresaId, { clave, valor: 'avisar' });
  }
}, 120_000);

describe('el anticipo de un retiro, con Contabilidad', () => {
  it('cada entrega carga la cuenta por cobrar una sola vez y deshacerla la devuelve', async () => {
    const custodioUsuarioId = (await operadorDeLaCuenta(de.cuenta)).usuarioId;
    const retiro = await pedir(RUTA_DE_RETIROS, {
      forma: 'cheque',
      chequeraId: de.chequeraId,
      monto: '1000.00',
      custodioUsuarioId,
    });
    const { descuento } = await pedir('/api/planilla/anticipos', {
      trabajadorId: de.escenario.trabajadorId,
      monto: '300.00',
    });
    const anticipos = `${RUTA_DE_RETIROS}/${retiro.id}/anticipos`;
    await pedir(anticipos, { descuentoId: descuento.id });
    const inicial = await saldoDeLaCuenta(de.cuentas.porCobrar);
    const entregar = () => pedir(`${anticipos}/${descuento.id}/entregar`, { constancia: 'firma' });
    const deshacer = () =>
      pedir(`${anticipos}/${descuento.id}/deshacer-entrega`, { motivo: 'La persona no llegó a recibirlo' });

    for (const vuelta of [1, 2]) {
      await entregar();
      expect(await saldoDeLaCuenta(de.cuentas.porCobrar), `entrega ${vuelta}`).toBe(inicial + 30_000);
      await deshacer();
      expect(await saldoDeLaCuenta(de.cuentas.porCobrar), `deshacer ${vuelta}`).toBe(inicial);
    }
    // Dos entregas y sus dos reversas: ninguna se repite ni se queda sin su contraria.
    expect(await partidasDelOrigen('planilla.anticipos', descuento.id)).toBe(4);
  }, 120_000);
});
