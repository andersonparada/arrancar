/**
 * CT-ORI-q para quien empieza la contabilidad el mismo día que la empresa: Cultivos no deja registrar nada anterior a ese
 * día, así que la apertura no recoge nada suyo y lo del primer día, anulado con la apertura armada, se deshace como
 * siempre.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, darPorArmadaLaApertura } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_PLANTACIONES, crearParcelaSembrable } from './soporte/escenario-de-ciclos.js';
import { entrada } from './soporte/escenario-de-kardex.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';

const INICIO = '2026-01-01';
const LA_VISPERA = '2025-12-31';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarProduccionContable>>;

beforeAll(async () => {
  e = await armarProduccionContable(entorno, 'elmismoinicio');
  await enlazarPerdidas();
  await entrada(e.propietario, {
    ...{ bodegaId: e.bodegaId, fecha: INICIO },
    renglones: [{ articuloId: e.insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
});

async function enlazarPerdidas(): Promise<void> {
  const mayor = await e.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '2', nombre: 'Gastos', esDeDetalle: false, naturaleza: 'deudora', tipo: 'resultados' },
  });
  expect(mayor.estado, JSON.stringify(mayor.cuerpo)).toBe(201);
  const datos = { codigo: '2.1', nombre: 'Pérdidas agrícolas', resultados: true };
  await e.enlazar('perdidas_agricolas', await crearCuentaDeDetalle(e.propietario, datos));
}

const sembradoAntes = () => e.nuevoCiclo({ fechaDeSiembraPlaneada: '2025-12-01' });

const cosechar = (cicloId: string, fecha: string) =>
  e.propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha, bodegaId: e.bodegaId },
    renglones: [{ articuloId: e.maizId, cantidad: '4', metodoDeMedicion: 'bascula' }],
  });

const perder = async (cicloId: string, fecha: string) => {
  const ficha = await e.propietario.get(`/api/cultivos/ciclos/${cicloId}`);
  const { parcelaId, areaSembradaM2 } = ficha.cuerpo.parcelas[0];
  return e.propietario.post('/api/cultivos/perdidas', {
    ...{ cicloId, fecha, causa: 'granizo', porcentaje: '50', soporte: 'acta_notarial' },
    parcelas: [{ parcelaId, superficieM2: areaSembradaM2 }],
  });
};

/** Una plantación sembrada antes del inicio, con el único costo que puede traer de antes: su saldo inicial. */
async function plantacionConCosto(): Promise<string> {
  const datos = { codigo: 'CP-PL', uso: 'cultivo_permanente' as const, desde: '2025-12-01' };
  const parcelaId = await crearParcelaSembrable(e.e, datos);
  const creada = await e.propietario.post(RUTA_DE_PLANTACIONES, {
    ...{ codigo: 'PL', localidadId: e.e.localidadId, cultivoId: e.e.permanenteId },
    ...{ fechaDeSiembra: '2025-12-01', plantas: 100 },
    parcelas: [{ parcelaId, cantidad: '0.5', unidad: 'manzana' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const ciclo = creada.cuerpo.cicloDeFormacionId as string;
  const saldo = await e.propietario.post(`/api/cultivos/ciclos/${ciclo}/saldo-inicial`, {
    fechaDeCorte: LA_VISPERA,
    renglones: [{ rubroId: e.rubroId, monto: '20.00' }],
  });
  expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(200);
  return `${RUTA_DE_PLANTACIONES}/${creada.cuerpo.id as string}`;
}

const hechos = () =>
  comoPropietario<{ nombre: string; estado: string; error_codigo: string | null }>(
    `select nombre, estado, error_codigo from contabilidad.hechos where empresa_id = $1 order by procesado_en`,
    [e.e.cuenta.empresaId],
  );

const partidasDeLoRecogido = (documentos: string[]) =>
  comoPropietario<{ total: number; recogidas: number }>(
    `select count(*)::int as total, count(*) filter (where de_lo_recogido)::int as recogidas
       from contabilidad.partidas where empresa_id = $1 and origen_documento_id = any($2)`,
    [e.e.cuenta.empresaId, documentos],
  );

const saldosDeExistencias = async () => (await e.saldos()).filter((_, indice) => [0, 2, 3].includes(indice));

describe('con la contabilidad desde el mismo día que la empresa', () => {
  it('un día antes del inicio no se registra nada que la apertura pueda recoger', async () => {
    const cicloId = await sembradoAntes();
    await e.aplicar(cicloId, INICIO);
    const plantacion = await plantacionConCosto();
    const antes = await hechos();

    const rechazos = [
      await e.propietario.post('/api/cultivos/aplicaciones', {
        ...{ cicloId, fecha: LA_VISPERA, bodegaId: e.bodegaId, rubroId: e.rubroId },
        renglones: [{ articuloId: e.insumoId, cantidad: '1' }],
      }),
      await cosechar(cicloId, LA_VISPERA),
      await perder(cicloId, LA_VISPERA),
      await e.propietario.post(`${plantacion}/iniciar-produccion`, { fecha: LA_VISPERA }),
    ];

    expect(rechazos.map(({ cuerpo }) => cuerpo.error?.codigo)).toEqual([
      'fecha_de_aplicacion_invalida',
      'fecha_de_cosecha_invalida',
      'fecha_de_perdida_invalida',
      'fecha_anterior_al_inicio',
    ]);
    expect(await hechos()).toEqual(antes);
  });

  it('lo del primer día, anulado con la apertura armada, se deshace en sus cuentas', async () => {
    const cicloId = await sembradoAntes();
    const antes = await saldosDeExistencias();
    const aplicacionId = await e.aplicar(cicloId, INICIO);
    const cosecha = await cosechar(cicloId, INICIO);
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
    const perdida = await perder(cicloId, INICIO);
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
    await darPorArmadaLaApertura(e.e.cuenta);

    await e.anular(`/api/cultivos/perdidas/${perdida.cuerpo.id}`);
    await e.anular(`/api/cultivos/cosechas/${cosecha.cuerpo.id}`);
    await e.anular(`/api/cultivos/aplicaciones/${aplicacionId}`);

    expect(await saldosDeExistencias()).toEqual(antes);
    for (const nombre of ['perdida_anulada', 'cosecha_anulada', 'aplicacion_anulada']) {
      expect(await e.hechosDe(`cultivos.${nombre}`)).toEqual([{ estado: 'contabilizado', error_codigo: null }]);
    }
    const porRevisar = (await hechos()).filter((h) => h.error_codigo === 'anulacion_de_lo_recogido_por_revisar');
    expect(porRevisar).toEqual([]);
    const documentos = [aplicacionId, cosecha.cuerpo.id as string, perdida.cuerpo.id as string];
    const [partidas] = await partidasDeLoRecogido(documentos);
    expect(partidas!.total).toBeGreaterThanOrEqual(6);
    expect(partidas!.recogidas).toBe(0);
  });
});
