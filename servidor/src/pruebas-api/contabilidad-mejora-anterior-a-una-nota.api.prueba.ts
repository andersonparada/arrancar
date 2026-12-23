/**
 * CT-ORI-e, C-6: una mejora que suma no se fecha antes de una nota de crédito vigente que pasó del valor en libros,
 * contable o fiscal; sin exceso, con la misma fecha o con la nota anulada, se acepta.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMeses, diferencias, exigir } from './soporte/escenario-de-apertura-de-activos.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  activoFacturado,
  anular,
  aplicarLinea,
  cifrasAl,
  empresaConNotas,
  enElDia,
  MEJORAS,
  registrarNota,
  type ActivoConFactura,
  type EmpresaConNotas,
} from './soporte/escenario-de-notas-con-exceso.js';

const entorno = usarEntornoApi();
let e: EmpresaConNotas;
type Nombre = 'base' | 'sinExceso' | 'mismaFecha' | 'soloFiscal' | 'anulada';
const activos = {} as Record<Nombre, ActivoConFactura>;
const notas = {} as Record<Nombre, { id: string; lineaId: string; excesoContable: string }>;

const NOTA = { costo: '11500.00', fecha: '2026-04-10' };

/** La mejora de Q3,000.00 escrita a mano, registrada el 12 de abril. */
const mejorar = (nombre: Nombre, fecha = '2026-04-05') =>
  enElDia('2026-04-12', () =>
    e.cuenta.propietario.post(MEJORAS, {
      ...{ activoId: activos[nombre].activoId, clase: 'mejora', fecha, descripcion: 'Ampliación', lineas: [] },
      costosManuales: [
        {
          contrapartida: 'compra_sin_factura',
          claseDeCosto: 'otro',
          monto: '3000.00',
          documentoDeSoporte: 'Factura 55',
        },
      ],
    }),
  );

async function darNota(nombre: Nombre, costo = NOTA.costo): Promise<void> {
  const pedida = { ...NOTA, costo };
  const lineaId = await registrarNota(e, activos[nombre], pedida);
  const respuesta = await aplicarLinea(e, activos[nombre].activoId, { ...pedida, lineaId });
  exigir(respuesta, 201);
  notas[nombre] = { ...respuesta.cuerpo, lineaId };
}

/** Lo que la mejora no debe dejar si se rechaza. */
const huellas = async () => {
  const [fila] = await comoPropietario(
    `select (select count(*) from activos_fijos.mejoras where empresa_id = $1) as mejoras,
            (select count(*) from activos_fijos.costos where empresa_id = $1) as costos,
            (select count(*) from activos_fijos.tramos where empresa_id = $1) as tramos,
            (select count(*) from contabilidad.hechos where empresa_id = $1) as hechos,
            (select count(*) from core.auditoria where empresa_id = $1) as auditoria`,
    [e.cuenta.empresaId],
  );
  return fila;
};

/** Lo que las partidas de las mejoras del activo dejan en «Otros ingresos», en centavos. */
const otrosIngresos = async (nombre: Nombre) => {
  const [fila] = await comoPropietario<{ saldo: number }>(
    `select coalesce(round(sum(l.haber - l.debe) * 100), 0)::int as saldo
       from contabilidad.lineas_de_partida l
       join contabilidad.partidas p on p.id = l.partida_id and p.empresa_id = l.empresa_id
       join contabilidad.cuentas c on c.id = l.cuenta_id
       join activos_fijos.mejoras m on m.id::text = p.origen_documento_id::text
      where m.activo_id = $1 and c.nombre = 'Otros ingresos' and p.estado = 'contabilizada'`,
    [activos[nombre].activoId],
  );
  return fila!.saldo;
};

const cuotaDeAbril = async (nombre: Nombre) => {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select monto::text as monto from activos_fijos.cuotas
      where activo_id = $1 and periodo = '2026-04-01' and libro = 'contable'`,
    [activos[nombre].activoId],
  );
  return fila?.monto;
};

beforeAll(async () => {
  instalarDestinoFalso();
  e = await empresaConNotas(entorno, { usuario: 'mejoraantesdenota' });
  for (const nombre of ['base', 'sinExceso', 'mismaFecha', 'anulada'] as const)
    activos[nombre] = await activoFacturado(e, '2026-01-01');
  activos.soloFiscal = await activoFacturado(e, '2026-01-01', { meses: 120 });
  await enElDia('2026-04-01', () => cerrarMeses(e, '2026-01-01', '2026-02-01', '2026-03-01'));
  for (const nombre of ['base', 'mismaFecha', 'soloFiscal', 'anulada'] as const) await darNota(nombre);
  await darNota('sinExceso', '5000.00');
});

afterAll(() => vi.restoreAllMocks());

describe('antes de cerrar abril', () => {
  it('con exceso se rechaza, sin costos, tramos, evento ni auditoría', async () => {
    expect(notas.base.excesoContable).toBe('2500.00');
    const antes = await huellas();

    const rechazada = await mejorar('base');

    expect(rechazada.cuerpo.error).toMatchObject({
      codigo: 'mejora_anterior_a_una_nota',
      mensaje:
        'El activo tiene una nota de crédito del 10/04/2026 que pasó de su valor en libros, contable o fiscal. ' +
        'Anule esa nota, registre la mejora y vuelva a aplicar la nota. La fecha del documento no cambia.',
    });
    expect(await huellas()).toEqual(antes);
  });

  it('anular la nota, registrar la mejora y volver a aplicar la nota no deja exceso', async () => {
    exigir(await anular(e, notas.base.id, '2026-04-12'));
    exigir(await mejorar('base'), 201);

    const otra = await aplicarLinea(e, activos.base.activoId, { ...NOTA, lineaId: notas.base.lineaId });

    exigir(otra, 201);
    expect(otra.cuerpo.excesoContable).toBe('0.00');
    expect(await otrosIngresos('base')).toBe(0);
    const excesos = await comoPropietario<{ total: string }>(
      `select sum(exceso_de_nota_de_credito)::text as total from activos_fijos.tramos
        where mejora_id = $1`,
      [otra.cuerpo.id],
    );
    expect(excesos[0]!.total).toBe('0.00');
  });

  it('sin exceso, con la misma fecha o con la nota anulada se acepta', async () => {
    exigir(await mejorar('sinExceso'), 201);
    exigir(await mejorar('mismaFecha', NOTA.fecha), 201);
    exigir(await anular(e, notas.anulada.id, '2026-04-12'));
    exigir(await mejorar('anulada'), 201);

    expect(await otrosIngresos('mismaFecha')).toBe(250_000);
  });

  it('el exceso solo fiscal también la rechaza', async () => {
    expect(notas.soloFiscal.excesoContable).toBe('0.00');

    const rechazada = await mejorar('soloFiscal');

    expect(rechazada.cuerpo.error).toMatchObject({ codigo: 'mejora_anterior_a_una_nota' });
  });
});

describe('con abril cerrado', () => {
  beforeAll(async () => {
    await enElDia('2026-05-01', () => cerrarMeses(e, '2026-04-01'));
  });

  it('el remedio deja las cifras en orden de fecha y el mayor cuadra con el auxiliar', async () => {
    // Q500.00 de valor en libros entre los 9 meses que faltan.
    expect(await cuotaDeAbril('base')).toBe('55.56');
    expect(await cifrasAl(e, activos.base.activoId, '2026-04-01')).toMatchObject({
      costo: '3500.00',
      acumulada: '3055.56',
    });
    expect(await diferencias(e, '2026-04-30')).toEqual([]);
  });

  it('sin exceso la cuota es la misma que en orden de fecha', async () => {
    expect(await cuotaDeAbril('sinExceso')).toBe('777.78');
    expect(await cifrasAl(e, activos.sinExceso.activoId, '2026-04-01')).toMatchObject({ costo: '10000.00' });
  });
});
