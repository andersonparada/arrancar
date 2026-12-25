/**
 * Cultivos llega a Contabilidad por Inventarios y Activos fijos (CU-CT-b, §9.3): los insumos aplicados y la cosecha contra
 * el inventario del tipo de cada artículo, la plantación en producción al activo de su clase, y el cierre del ciclo, que
 * se contabiliza con el reparto por salida de Inventarios (CU-CT-c).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './soporte/escenario-de-ciclos.js';
import { armarProduccionContable } from './soporte/escenario-de-produccion-contable.js';

const entorno = usarEntornoApi();
type Produccion = Awaited<ReturnType<typeof armarProduccionContable>>;
let e: Produccion['e'];
let propietario: Produccion['propietario'];
let cuentas: Produccion['cuentas'];
let bodegaId: Produccion['bodegaId'];
let maizId: Produccion['maizId'];
let nuevoCiclo: Produccion['nuevoCiclo'];
let aplicar: Produccion['aplicar'];
let anular: Produccion['anular'];
let saldos: Produccion['saldos'];
let hechosDe: Produccion['hechosDe'];
let hechosConErrorDeActivos: Produccion['hechosConErrorDeActivos'];
let plantacionConCosto: Produccion['plantacionConCosto'];

beforeAll(async () => {
  ({
    e,
    propietario,
    cuentas,
    bodegaId,
    maizId,
    nuevoCiclo,
    aplicar,
    anular,
    saldos,
    hechosDe,
    hechosConErrorDeActivos,
    plantacionConCosto,
  } = await armarProduccionContable(entorno, 'hechosproduccion'));
});

describe('insumos y cosecha', () => {
  it('la aplicación pasa del inventario de materia prima a en proceso, y anularla la devuelve', async () => {
    const cicloId = await nuevoCiclo();
    const [enProceso, , materia] = await saldos();

    const aplicacionId = await aplicar(cicloId);

    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(enProceso! + 2_000);
    expect(await saldoDeLaCuenta(cuentas.materia)).toBe(materia! - 2_000);
    await anular(`/api/cultivos/aplicaciones/${aplicacionId}`);
    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(enProceso);
    expect(await saldoDeLaCuenta(cuentas.materia)).toBe(materia);
  });

  it('la cosecha entra al inventario de producto terminado, anularla la deshace y el cierre se contabiliza', async () => {
    const cicloId = await nuevoCiclo();
    await aplicar(cicloId);
    const antes = await saldos();
    const cosechar = () =>
      propietario.post('/api/cultivos/cosechas', {
        ...{ cicloId, fecha: '2026-09-15', bodegaId },
        renglones: [{ articuloId: maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
      });

    const primera = await cosechar();
    expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
    const entro = (await saldoDeLaCuenta(cuentas.producto)) - antes[3]!;
    expect(entro).toBeGreaterThan(0);
    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(antes[0]! - entro);
    await anular(`/api/cultivos/cosechas/${primera.cuerpo.id as string}`);
    expect(await saldos()).toEqual(antes);

    expect((await cosechar()).estado).toBe(201);
    // La cosecha se llevó todo lo acumulado: con otra aplicación el cierre tiene qué liquidar.
    await aplicar(cicloId);
    const conLaCosecha = await saldos();
    const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(await hechosDe('cultivos.ciclo_cerrado')).toEqual([{ estado: 'contabilizado', error_codigo: null }]);
    // Cerrado el ciclo, «en proceso» queda como estaba antes de sembrarlo.
    expect(await saldoDeLaCuenta(cuentas.enProceso)).toBe(antes[0]! - 2_000);
    const reabierto = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltó un costo' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await hechosDe('cultivos.ciclo_reabierto')).toEqual([{ estado: 'contabilizado', error_codigo: null }]);
    expect(await saldos()).toEqual(conLaCosecha);
  });

  it('una anulación cuya alta quedó sin enlace no se da por resuelta', async () => {
    const parcelaId = await crearParcelaSembrable(e, { codigo: 'CP-PE', uso: 'cultivo_anual' });
    const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, { codigo: 'CP-PE' }));
    const cicloId = creado.cuerpo.id as string;
    await aplicar(cicloId);
    const perdida = await propietario.post('/api/cultivos/perdidas', {
      ...{ cicloId, fecha: '2026-09-15', causa: 'granizo', soporte: 'ninguno', porcentaje: '50' },
      parcelas: [{ parcelaId, superficieM2: '1000' }],
    });
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);

    await anular(`/api/cultivos/perdidas/${perdida.cuerpo.id as string}`);

    expect(await hechosDe('cultivos.perdida_registrada')).toEqual([
      { estado: 'con_error', error_codigo: 'falta_enlace' },
    ]);
    expect(await hechosDe('cultivos.perdida_anulada')).toEqual([
      { estado: 'con_error', error_codigo: 'alta_por_contabilizar' },
    ]);
  });
});

describe('plantación en producción', () => {
  it('el costo pasa de en formación al activo una sola vez, sin exigir «construcciones en curso»', async () => {
    const ruta = await plantacionConCosto('PL-CT');
    const antes = await saldos();
    const [, formacion, , , activo] = antes;

    const inicio = await propietario.post(`${ruta}/iniciar-produccion`, { fecha: '2026-09-10' });

    expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
    expect(await saldoDeLaCuenta(cuentas.formacion)).toBe(formacion! - 2_000);
    expect(await saldoDeLaCuenta(cuentas.activo)).toBe(activo! + 2_000);
    expect(await hechosConErrorDeActivos()).toEqual([]);
    const anulado = await propietario.post(`${ruta}/anular-inicio`, { motivo: 'Se adelantó' });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(await saldos()).toEqual(antes);
    expect(await hechosConErrorDeActivos()).toEqual([]);
  });
});
