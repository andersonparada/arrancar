/**
 * CT-ORI-b, caso F (prueba 6 del diseño): un costo anulado después del corte está en la apertura y su anulación lleva
 * partida contra la misma cuenta que usa la capitalización. Da igual anularlo antes o después de armar la apertura.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  activoCon,
  armarApertura,
  diferencias,
  empresaDeApertura,
  exigir,
  iniciarContabilidad,
  saldoAl,
  type EmpresaDeApertura,
} from './soporte/escenario-de-apertura-de-activos.js';

const entorno = usarEntornoApi();

/** Anula el costo del activo con el reloj del servidor en el 8 de noviembre, después del corte. */
async function anularElCosto({ cuenta }: EmpresaDeApertura, activoId: string): Promise<void> {
  const [costo] = await comoPropietario<{ id: string }>('select id from activos_fijos.costos where activo_id = $1', [
    activoId,
  ]);
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-08T18:00:00Z') });
  try {
    const ruta = `/api/activos-fijos/costos/${costo!.id}/anular`;
    exigir(await cuenta.propietario.post(ruta, { motivo: 'No era de la obra' }));
  } finally {
    vi.useRealTimers();
  }
}

/** Las líneas de la partida de la anulación: su fecha, su cuenta y lo que carga o abona, en centavos. */
const lineasDeLaAnulacion = ({ cuenta }: EmpresaDeApertura) =>
  comoPropietario<{ fecha: string; cuenta: string; monto: number }>(
    `select p.fecha::text as fecha, l.cuenta_id as cuenta, round((l.debe - l.haber) * 100)::int as monto
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
      where p.empresa_id = $1 and p.tipo <> 'apertura' and p.estado = 'contabilizada'
      order by monto`,
    [cuenta.empresaId],
  );

describe.each([
  { orden: 'antes', usuario: 'aperturacostoantes' },
  { orden: 'después', usuario: 'aperturacostoluego' },
])('caso F: costo anulado $orden de armar la apertura', ({ orden, usuario }) => {
  let empresa: EmpresaDeApertura;

  beforeAll(async () => {
    empresa = await empresaDeApertura(entorno, { usuario, desde: '2026-10-01' });
    const obra = await activoCon(empresa, { fecha: '2026-10-10', monto: '1000.00' });
    await iniciarContabilidad(empresa, '2026-11-01');
    if (orden === 'antes') await anularElCosto(empresa, obra);
    await armarApertura(empresa);
    if (orden === 'después') await anularElCosto(empresa, obra);
  });

  it('la apertura lo lleva en construcciones en curso, sin depreciación', async () => {
    expect(await saldoAl(empresa.cuentas.obra, '2026-11-01')).toBe(100_000);
    expect(await saldoAl(empresa.cuentas.acumulada, '2026-11-01')).toBe(0);
    expect(await diferencias(empresa, '2026-11-01')).toEqual([]);
  });

  it('la partida de la anulación lo abona el 8 de noviembre contra la cuenta de su procedencia y la cuenta queda en cero', async () => {
    const { obra, manuales } = empresa.cuentas;

    expect(await lineasDeLaAnulacion(empresa)).toEqual([
      { fecha: '2026-11-08', cuenta: obra, monto: -100_000 },
      { fecha: '2026-11-08', cuenta: manuales, monto: 100_000 },
    ]);
    expect(await saldoAl(obra, '2026-11-08')).toBe(0);
    expect(await diferencias(empresa, '2026-11-08')).toEqual([]);
  });
});
