/**
 * CU-7h: quien registra, anula y cierra sin `parcelas.contratos.ver` ve la parcela, pero nunca el contrato, el dueño de
 * la tierra, el porcentaje ni la cuenta de la renta. Se revisa el cuerpo completo de cada respuesta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuerpoDeCiclo, RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { armarRentaAlCerrar, PORCENTAJE, type RentaAlCerrar } from './soporte/escenario-de-renta-al-cerrar.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const COSECHAS = '/api/cultivos/cosechas';
const DE_LA_CUENTA = ['cuenta_de_la_renta', 'cosecha_repartida_por_area'];
const entorno = usarEntornoApi();
let r: RentaAlCerrar;
let pesador: ClienteApi;
let cultivoId = '';
let contador = 0;

beforeAll(async () => {
  r = await armarRentaAlCerrar(entorno, 'sinvercontratos');
  cultivoId = await r.cultivoCon('Maíz sin contratos', [{ codigo: 'MAIZ' }]);
  const permisos = [
    ...['cultivos.cosechas.ver', 'cultivos.cosechas.crear', 'cultivos.cosechas.anular'],
    ...['cultivos.ciclos.ver', 'cultivos.ciclos.cerrar'],
  ];
  const datos = { nombres: 'Caporal', apellidos: 'Deprueba', permisos };
  pesador = await crearUsuarioConPermisos(entorno, r.e.siembras.cuenta, datos);
  const usuarioId = (await pesador.get('/api/sesion')).cuerpo.usuario.id as string;
  const localidades = { localidadIds: [r.e.siembras.localidadId] };
  await r.propietario.put(`/api/empresas/localidades/accesos/${usuarioId}`, localidades);
  await r.propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [r.bodegaId] });
});

afterAll(() => r.restablecer());

/** Un ciclo en las parcelas A (con contrato del 20 %) y B (sin contrato). */
async function cicloDeDosParcelas() {
  contador += 1;
  const [a, b] = [await r.parcela(), await r.parcela()];
  const contrato = await r.contratar([a], { pactado: 'MAIZ' });
  const cicloId = await r.creado(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(r.e.siembras, a, {
      codigo: `SV-${contador}`,
      cultivoId,
      parcelas: [a, b].map((parcelaId) => ({ parcelaId, cantidad: '0.5', unidad: 'manzana' })),
    }),
  );
  return { a, b, cicloId, ...contrato };
}

const cosechar = (cliente: ClienteApi, cicloId: string, [cantidad, parcelaId]: [string, string?]) =>
  cliente.post(COSECHAS, {
    ...{ cicloId, parcelaId: parcelaId ?? null, fecha: '2026-06-15', bodegaId: r.bodegaId },
    renglones: [{ articuloId: r.articulo.MAIZ, cantidad, metodoDeMedicion: 'bascula' }],
  });

const anular = (cliente: ClienteApi, cosechaId: string) =>
  cliente.post(`${COSECHAS}/${cosechaId}/anular`, { motivo: 'Prueba' });

function sinElTrato(cuerpo: unknown, contratoId: string): void {
  const texto = JSON.stringify(cuerpo);
  expect(texto).not.toContain('Julio Pérez');
  expect(texto).not.toContain(contratoId);
  expect(texto).not.toMatch(/porcentaje|contrato|20 %|renta en/i);
}

describe('registrar y anular sin ver los contratos', () => {
  it('registra con y sin parcela, ve la parcela y nada del trato', async () => {
    const { a, cicloId, contratoId } = await cicloDeDosParcelas();

    const conParcela = await cosechar(pesador, cicloId, ['100', a]);
    const sinParcela = await cosechar(pesador, cicloId, ['10']);
    const lista = await pesador.get(`${COSECHAS}?cicloId=${cicloId}`);

    expect([conParcela.estado, sinParcela.estado], JSON.stringify(conParcela.cuerpo)).toEqual([201, 201]);
    expect(conParcela.cuerpo).toMatchObject({ parcela: { codigo: expect.stringMatching(/^RP-/) } });
    expect(sinParcela.cuerpo).toMatchObject({ parcela: null, sinParcelaAnotada: true });
    for (const cuerpo of [conParcela.cuerpo, sinParcela.cuerpo, lista.cuerpo]) sinElTrato(cuerpo, contratoId);
  });

  it('la anulación que dejaría la renta sobre su tope se rechaza igual, con dos textos', async () => {
    const { a, b, cicloId, contratoId, numero } = await cicloDeDosParcelas();
    const deA = await cosechar(r.propietario, cicloId, ['100', a]);
    const deB = await cosechar(r.propietario, cicloId, ['50', b]);
    const renta = await r.devengar({ cicloId, contratoId }, 'MAIZ', { cantidad: '20' });
    expect(renta.estado, JSON.stringify(renta.cuerpo)).toBe(201);

    const delPesador = await anular(pesador, deA.cuerpo.id);
    const delDueno = await anular(r.propietario, deA.cuerpo.id);
    const otra = await anular(pesador, deB.cuerpo.id);
    const despues = await pesador.get(`${COSECHAS}/${deA.cuerpo.id}`);

    expect(delPesador.estado).toBe(422);
    expect(delPesador.cuerpo.error.mensaje).toBe(
      'No se puede anular esta cosecha porque ya se usó en las cuentas del ciclo. Avise a la administración y no la registre otra vez mientras tanto.',
    );
    expect(delPesador.cuerpo.error.detalles ?? null).toBeNull();
    sinElTrato(delPesador.cuerpo, contratoId);
    expect(delDueno.cuerpo.error.mensaje).toContain(
      `Sin ella, el 20 % del contrato ${numero} sería 0 Libra de MAIZ, y ya hay 20 anotados (06/2026: 20).`,
    );
    expect(delDueno.cuerpo.error.detalles).toMatchObject({ numeroDeContrato: numero, producto: 'MAIZ' });
    const sinIdentificadores = JSON.stringify(delDueno.cuerpo).replace(
      /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g,
      '',
    );
    expect(sinIdentificadores).not.toMatch(/monto|valorUnitario|175/i);
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(200);
    expect(despues.cuerpo.estado).toBe('vigente');
  });

  it('con renta estimada por mes se anula: el cierre la ajusta', async () => {
    const { a, cicloId, contratoId } = await cicloDeDosParcelas();
    await r.fijar(PORCENTAJE, 'estimado_mensual_con_ajuste');
    const deA = await cosechar(r.propietario, cicloId, ['100', a]);
    await r.devengar({ cicloId, contratoId }, 'MAIZ', { cantidad: '20' });

    const anulada = await anular(pesador, deA.cuerpo.id);
    await r.restablecer();

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });
});

describe('cerrar sin ver los contratos', () => {
  const codigosDe = (cuerpo: { avisos: { codigo: string }[] }) => cuerpo.avisos.map(({ codigo }) => codigo);

  it('la cuenta de la renta no sale en la propuesta ni en el resultado', async () => {
    const { cicloId } = await cicloDeDosParcelas();
    await cosechar(r.propietario, cicloId, ['100']);
    const ruta = `${RUTA_DE_CICLOS}/${cicloId}`;

    const delDueno = await r.propietario.post(`${ruta}/cierre/propuesta`, {});
    const propuesta = await pesador.post(`${ruta}/cierre/propuesta`, {});
    const cierre = await pesador.post(`${ruta}/cerrar`, {});

    expect(codigosDe(delDueno.cuerpo)).toEqual(expect.arrayContaining(DE_LA_CUENTA));
    expect(propuesta.estado, JSON.stringify(propuesta.cuerpo)).toBe(200);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    for (const cuerpo of [propuesta.cuerpo, cierre.cuerpo])
      expect(codigosDe(cuerpo).filter((codigo) => DE_LA_CUENTA.includes(codigo))).toEqual([]);
  });
});
