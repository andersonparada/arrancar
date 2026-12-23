/** PL-8g (§37.25, 5): inicio de la contabilidad el 10 de julio, entrega el 3 y corrección el 15. */
import { expect, it, vi } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  anularPorError,
  cerrarLaCarga,
  enlazarCuentas,
  entregarAnticipo,
  iniciarContabilidad,
  movimientosDeCaja,
  ok,
  otraPersona,
  prepararEmpresa,
  saldosDe,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();

it('la partida del correcto lleva la fecha de la corrección, para que la caja tenga su contrapartida', async () => {
  const empresa = await prepararEmpresa(entorno, 'mitaddejulio', '2026-01-01');
  const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
  const deA = await entregarAnticipo(empresa, a, { fecha: '2026-07-03' });
  // La apertura se arma al iniciar, después de lo ya entregado.
  vi.setSystemTime(new Date('2026-07-15T18:30:00Z'));
  await cerrarLaCarga(empresa.cuenta);
  await iniciarContabilidad(empresa.cuenta, '2026-07-10', 'posterior');
  await enlazarCuentas(empresa);
  ok(await empresa.cuenta.propietario.post('/api/contabilidad/hechos/reprocesar', {}));

  const respuesta = await anularPorError(empresa.cuenta.propietario, {
    descuentoId: deA,
    a: { trabajadorId: b, fecha: '2026-07-03' },
  });

  ok(respuesta);
  const deB = respuesta.cuerpo.corregidoEnDescuentoId as string;
  const movimientos = await movimientosDeCaja(empresa, [deA, deB]);
  expect(movimientos.map(({ fecha, centavos }) => [fecha, centavos]).sort()).toEqual([
    ['2026-07-15', -50_000],
    ['2026-07-15', 50_000],
  ]);
  const saldos = await saldosDe(empresa, [deA, deB], [a, b]);
  expect(saldos).toEqual({ porCobrar: [-50_000, 50_000], caja: 0, otrasCuentas: 0 });
});
