/**
 * CU-5de, P-3: al cerrar un ciclo sin rentas devengadas, el porcentaje sale del artículo del contrato si se cosechó;
 * si se cosechó otro, no se devenga sin confirmar. Con `a_la_cosecha` solo se avisa, con contrato, producto y unidad.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearParcelaSembrable, cuerpoDeCiclo, RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeAsignaciones,
  propietarioDe,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { crearTerceroDePrueba, cuerpoDeContrato, RUTA_DE_CONTRATOS } from './soporte/escenario-de-contratos.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { CONDICIONES_EN_ESPECIE } from './soporte/escenario-de-renta-en-especie.js';

const PORCENTAJE = 'cultivos.renta_en_especie.porcentaje';
const DISTINTO = 'cultivos.renta_en_especie.articulo_distinto';
const PRECIOS = { MAIZ: '175.00', SILO: '450.00', FRIJOL: '300.00', TABACO: '900.00' } as const;
type Codigo = keyof typeof PRECIOS;

const entorno = usarEntornoApi();
let e: EscenarioDeAsignaciones;
let bodegaId = '';
let contraparteId = '';
let contador = 0;
const articulo = {} as Record<Codigo, string>;
/** Milpa con un destino por principal; milpa de maíz y silo sin destino; y tabaco. */
let milpa = '';
let revuelta = '';
let tabaco = '';
let grano: string | null = null;
let ensilado: string | null = null;

const propietario = () => propietarioDe(e);

const creado = async (ruta: string, cuerpo: Record<string, unknown>): Promise<string> => {
  const respuesta = await propietario().post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
};

async function fijar(clave: string, valor: string): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.siembras.cuenta.empresaId });
  const cuerpo = { nivel: 'empresa', valor, motivo: 'Prueba' };
  const respuesta = await entorno.soporte.put(`/api/configuracion/${clave}`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}

async function cultivoCon(
  nombre: string,
  productos: { codigo: Codigo; papel?: string; destinoId?: string | null }[],
): Promise<string> {
  const id = await creado('/api/cultivos/cultivos', { nombre, clase: 'anual', diasDeCiclo: 120, activo: true });
  const respuesta = await propietario().put(`/api/cultivos/cultivos/${id}/productos`, {
    productos: productos.map(({ codigo, papel = 'principal', destinoId = null }) => ({
      ...{ articuloId: articulo[codigo], papel, destinoId, cuentaEnProduccion: true },
      precioDeReferencia: PRECIOS[codigo],
    })),
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return id;
}

interface Siembra {
  cultivoId: string;
  destinoId?: string | null;
  /** Fecha y cantidad de cada cosecha. */
  cosechas: [Codigo, string, string?][];
  /** El artículo del contrato; nulo si no tiene. */
  pactado: Codigo | null;
  desde?: string;
}

/** Un ciclo cosechado en una parcela con un contrato del 20 %. */
async function sembrar({ cultivoId, destinoId = null, cosechas, pactado, desde = '2026-01-01' }: Siembra) {
  contador += 1;
  const parcelaId = await crearParcelaSembrable(e.siembras, { codigo: `RP-${contador}`, uso: 'cultivo_anual' });
  const ciclo = { codigo: `RPC-${contador}`, cultivoId, destinoId };
  const cicloId = await creado(RUTA_DE_CICLOS, cuerpoDeCiclo(e.siembras, parcelaId, ciclo));
  const base = { localidadId: e.siembras.localidadId, contraparteId, parcelaIds: [parcelaId] };
  const contrato = await propietario().post(
    RUTA_DE_CONTRATOS,
    cuerpoDeContrato(base, {
      ...CONDICIONES_EN_ESPECIE,
      ...{ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha', porcentajeDeCosecha: '20' },
      ...{ cantidadPorPeriodo: null, unidadDeEspecie: null, fechaDeInicio: desde },
      articuloId: pactado === null ? null : articulo[pactado],
    }),
  );
  expect(contrato.estado, JSON.stringify(contrato.cuerpo)).toBe(201);
  for (const [codigo, cantidad, fecha = '2026-06-15'] of cosechas)
    await creado('/api/cultivos/cosechas', {
      cicloId,
      fecha,
      bodegaId,
      renglones: [{ articuloId: articulo[codigo], cantidad, metodoDeMedicion: 'bascula' }],
    });
  return { cicloId, contratoId: contrato.cuerpo.id as string, numero: contrato.cuerpo.numero as number };
}

const proponer = async (cicloId: string) => {
  const propuesta = await propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cierre/propuesta`, {});
  expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
  return propuesta.cuerpo as { ajustesDeRenta: Record<string, unknown>[]; avisos: { mensaje: string }[] };
};
const cerrar = (cicloId: string, ajustesDeRenta: Record<string, unknown>[] = []) =>
  propietario().post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { ajustesDeRenta });
const mensajesDe = (cuerpo: { avisos: { mensaje: string }[] }) =>
  cuerpo.avisos.map(({ mensaje }) => mensaje).join('\n');

const delArticulo = (codigo: Codigo, cantidad: string, extra: Record<string, unknown> = {}) => ({
  articuloId: articulo[codigo],
  cantidad,
  ...extra,
});

beforeAll(async () => {
  e = await armarEscenarioDeAsignaciones(entorno, 'rentaproducto');
  const referencias = await crearReferencias(propietario());
  bodegaId = await crearBodega(propietario());
  for (const codigo of Object.keys(PRECIOS) as Codigo[])
    articulo[codigo] = await crearArticuloDe(e.siembras.cuenta, referencias, {
      ...{ codigo, nombre: codigo, tipoDeInventario: 'producto_terminado', manejaLotes: true },
    });
  const destinos = (await propietario().get('/api/cultivos/destinos')).cuerpo as { id: string; nombre: string }[];
  const destino = async (nombre: string) =>
    destinos.find((uno) => uno.nombre === nombre)?.id ??
    (await creado('/api/cultivos/destinos', { nombre, activo: true }));
  [grano, ensilado] = [await destino('Grano'), await destino('Silo')];
  milpa = await cultivoCon('Milpa por destino', [
    { codigo: 'MAIZ', destinoId: grano },
    { codigo: 'SILO', destinoId: ensilado },
    { codigo: 'FRIJOL', papel: 'coproducto' },
  ]);
  revuelta = await cultivoCon('Milpa revuelta', [{ codigo: 'MAIZ' }, { codigo: 'SILO', papel: 'coproducto' }]);
  tabaco = await cultivoCon('Tabaco de prueba', [{ codigo: 'TABACO' }]);
  contraparteId = await crearTerceroDePrueba(propietario(), 'Julio Pérez, S. A.');
});

afterAll(async () => {
  for (const clave of [PORCENTAJE, DISTINTO])
    await entorno.soporte.delete(`/api/configuracion/${clave}?nivel=empresa&motivo=Limpieza`);
});

const enGrano = () => ({ cultivoId: milpa, destinoId: grano });
const enSilo = () => ({ cultivoId: milpa, destinoId: ensilado });

describe('con estimado mensual, el cierre devenga del producto que corresponde', () => {
  beforeAll(() => fijar(PORCENTAJE, 'estimado_mensual_con_ajuste'));

  it('del artículo del contrato si se cosechó', async () => {
    const maiz = await sembrar({ ...enGrano(), cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
    const frijol = await sembrar({
      ...enGrano(),
      cosechas: [
        ['MAIZ', '50'],
        ['FRIJOL', '10'],
      ],
      pactado: 'FRIJOL',
    });

    const cierre = await cerrar(maiz.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([delArticulo('MAIZ', '10.0000', { monto: '1750.00' })]);
    expect((await proponer(frijol.cicloId)).ajustesDeRenta).toMatchObject([delArticulo('FRIJOL', '2.0000')]);
  });

  it('sin artículo, del principal del destino, y se dice cuál', async () => {
    const silo = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: null });

    const cierre = await cerrar(silo.cicloId);

    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(cierre.cuerpo.cierre.ajustesDeRenta).toMatchObject([delArticulo('SILO', '6.0000', { monto: '2700.00' })]);
    expect(mensajesDe(cierre.cuerpo)).toContain(
      `Julio Pérez, S. A., contrato ${silo.numero}: no tiene artículo (dice «maíz»). La renta se calculó sobre SILO.`,
    );
  });

  it('otro producto no se devenga sin confirmar: la propuesta lo dice y el cierre se rechaza', async () => {
    const { cicloId, contratoId, numero } = await sembrar({
      ...enSilo(),
      cosechas: [['SILO', '30']],
      pactado: 'MAIZ',
    });

    const propuesta = await proponer(cicloId);
    const rechazado = await cerrar(cicloId);

    expect(propuesta.ajustesDeRenta).toMatchObject([
      delArticulo('SILO', '6.0000', { articuloDistinto: 'por_confirmar' }),
    ]);
    expect(rechazado.estado).toBe(422);
    expect(rechazado.cuerpo.error).toMatchObject({
      codigo: 'articulo_de_renta_por_confirmar',
      detalles: { contratos: [{ contratoId, numero }] },
    });
    expect(rechazado.cuerpo.error.mensaje).toContain('paga MAIZ y este ciclo no lo cosechó. El 20 % de SILO son 6');

    const confirmado = await cerrar(cicloId, [{ contratoId, confirmarArticuloDistinto: true }]);

    expect(confirmado.estado, JSON.stringify(confirmado.cuerpo)).toBe(200);
    expect(confirmado.cuerpo.cierre.ajustesDeRenta).toMatchObject([delArticulo('SILO', '6.0000')]);
    expect(mensajesDe(confirmado.cuerpo)).toContain('se devenga 6');
  });

  it('a cero con su motivo cierra; con `bloquear` es lo único que se puede', async () => {
    const aCero = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: 'MAIZ' });
    const bloqueado = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: 'MAIZ' });
    const sinDevengar = { cantidad: '0', motivo: 'Este año no paga' };

    const cerrado = await cerrar(aCero.cicloId, [{ contratoId: aCero.contratoId, ...sinDevengar }]);
    await fijar(DISTINTO, 'bloquear');
    const confirmando = await cerrar(bloqueado.cicloId, [
      { contratoId: bloqueado.contratoId, confirmarArticuloDistinto: true },
    ]);
    const propuesta = await proponer(bloqueado.cicloId);
    const enCero = await cerrar(bloqueado.cicloId, [{ contratoId: bloqueado.contratoId, ...sinDevengar }]);
    await fijar(DISTINTO, 'avisar');

    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    expect(confirmando.cuerpo.error?.codigo).toBe('articulo_de_renta_distinto');
    expect(confirmando.cuerpo.error?.mensaje).toContain('la empresa no permite otro producto');
    expect(propuesta.ajustesDeRenta).toMatchObject([{ articuloDistinto: 'bloqueado' }]);
    expect(enCero.estado, JSON.stringify(enCero.cuerpo)).toBe(200);
  });

  it('el tabaco que nadie pactó y la milpa cortada entera para silo se proponen por confirmar', async () => {
    const hoja = await sembrar({ cultivoId: tabaco, cosechas: [['TABACO', '10']], pactado: 'MAIZ' });
    const cortada = await sembrar({ cultivoId: revuelta, cosechas: [['SILO', '30']], pactado: 'MAIZ' });

    for (const [ciclo, codigo, cantidad] of [
      [hoja, 'TABACO', '2.0000'],
      [cortada, 'SILO', '6.0000'],
    ] as const) {
      const { ajustesDeRenta } = await proponer(ciclo.cicloId);
      expect(ajustesDeRenta).toMatchObject([delArticulo(codigo, cantidad, { articuloDistinto: 'por_confirmar' })]);
      expect((await cerrar(ciclo.cicloId)).cuerpo.error?.codigo).toBe('articulo_de_renta_por_confirmar');
    }
  });
});

describe('con renta a la cosecha, el cierre solo avisa', () => {
  beforeAll(() => fijar(PORCENTAJE, 'a_la_cosecha'));

  it('lo que falta se dice con contrato, producto y unidad, y no se devenga', async () => {
    const maiz = await sembrar({ ...enGrano(), cosechas: [['MAIZ', '50']], pactado: 'MAIZ' });
    const silo = await sembrar({ ...enSilo(), cosechas: [['SILO', '30']], pactado: 'MAIZ' });

    const propuesta = await proponer(maiz.cicloId);
    const otro = await cerrar(silo.cicloId);

    expect(propuesta.ajustesDeRenta).toEqual([]);
    expect(mensajesDe(propuesta)).toContain(
      `Julio Pérez, S. A., contrato ${maiz.numero}: faltan 10 Libra de MAIZ (20 % de 50). Revise si falta devengar.`,
    );
    expect(otro.estado, JSON.stringify(otro.cuerpo)).toBe(200);
    expect(mensajesDe(otro.cuerpo)).toContain(
      'paga MAIZ y este ciclo no lo cosechó. El 20 % de SILO son 6 Libra: revise si falta devengar.',
    );
  });

  it('la vida del ciclo llega a la última cosecha de cualquier producto', async () => {
    const cosechas: Siembra['cosechas'] = [
      ['MAIZ', '50'],
      ['FRIJOL', '10', '2026-08-15'],
    ];
    const despuesDelMaiz = await sembrar({ ...enGrano(), cosechas, pactado: 'FRIJOL', desde: '2026-07-01' });
    const despuesDeTodo = await sembrar({ ...enGrano(), cosechas, pactado: 'FRIJOL', desde: '2026-09-01' });

    expect(mensajesDe(await proponer(despuesDelMaiz.cicloId))).toContain('faltan 2 Libra de FRIJOL');
    expect(mensajesDe(await proponer(despuesDeTodo.cicloId))).not.toContain('contrato');
  });
});
