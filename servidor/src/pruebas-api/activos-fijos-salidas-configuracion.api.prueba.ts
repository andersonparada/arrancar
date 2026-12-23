/**
 * CT-ORI-g: las cuatro claves de `activos-fijos` cambian lo que responde el servidor (la causa y la procedencia
 * propuestas y los avisos de las notas de crédito).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { datosDeActivo } from './soporte/escenario-de-activos.js';
import { capitalizar, RUTA_ACTIVOS, RUTA_BANDEJA } from './soporte/escenario-de-bandeja-de-activos.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import {
  capitalizarLinea,
  comprar,
  exigir,
  notaDeCredito,
  prepararPuente,
  type EmpresaDePuente,
} from './soporte/escenario-de-puente-de-activos.js';

const entorno = usarEntornoApi();
let p: EmpresaDePuente;

beforeAll(async () => {
  instalarDestinoFalso();
  p = await prepararPuente(entorno, 'salidasconfig', { sinCompraPrevia: true });
  exigir(await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: p.e.cuenta.empresaId }));
});

async function fijar(clave: string, valor: unknown): Promise<void> {
  const ruta = `/api/configuracion/activos-fijos.${clave}`;
  exigir(await entorno.soporte.put(ruta, { nivel: 'empresa', valor }), 204);
}

async function pedir(ruta: string) {
  const respuesta = await p.e.cuenta.propietario.get(ruta);
  exigir(respuesta);
  return respuesta.cuerpo;
}

describe('lo que se propone', () => {
  it('la causa al descartar una compra anterior al inicio de la empresa sigue la clave', async () => {
    const { lineaId } = await comprar(p, { fecha: '2025-05-10' });
    const propuesta = () => pedir(`${RUTA_BANDEJA}/${lineaId}/propuesta-de-gasto`);

    expect((await propuesta()).causaPropuesta).toBe('saldos_iniciales');
    for (const [valor, esperada] of [
      ['gasto', 'gasto'],
      ['ninguna', null],
      ['saldos_iniciales', 'saldos_iniciales'],
    ] as const) {
      await fijar('bandeja.causa_al_descartar_compra_anterior', valor);
      expect(await propuesta()).toMatchObject({ pideCausa: true, causaPropuesta: esperada });
    }
  });

  it('la procedencia de un costo manual sigue la clave', async () => {
    const datos = datosDeActivo(p.e.claseVehiculosId, { descripcion: 'Bodega', fechaDeAdquisicion: HOY });
    const activo = await p.e.cuenta.propietario.post(RUTA_ACTIVOS, datos);
    exigir(activo, 201);
    const propuesta = () => pedir(`${RUTA_ACTIVOS}/${activo.cuerpo.id}/costos/propuesta?claseDeCosto=importacion`);

    expect((await propuesta()).procedenciaPropuesta).toBe('segun_clase');
    await fijar('costos.procedencia_propuesta', 'ninguna');

    expect((await propuesta()).procedenciaPropuesta).toBe('ninguna');
  });
});

/** Una factura capitalizada en un activo nuevo y una nota suya, con o sin marca. */
async function facturaConNota(marcada: boolean) {
  const factura = await comprar(p, { fecha: HOY });
  const { activoId } = await capitalizarLinea(p, { lineaId: factura.lineaId, monto: '10000.00' });
  const notaId = await notaDeCredito(p, factura.documentoId, { fecha: HOY, marcada });
  return { activoId, notaId };
}

describe('los avisos de las notas de crédito', () => {
  it.each([
    [true, 1],
    [false, 0],
  ])('al aplicar una nota sin marca, con el aviso en %s salen %i', async (encendido, cuantos) => {
    await fijar('bandeja.avisar_nota_sin_marca', encendido);
    const { activoId, notaId } = await facturaConNota(false);

    const respuesta = await capitalizar(p.e, [{ lineaId: notaId, monto: '-2000.00', activoId }]);

    exigir(respuesta, 201);
    expect(respuesta.cuerpo.avisos).toHaveLength(cuantos);
  });

  it.each([
    [true, 1],
    [false, 0],
  ])('al descartar la nota de una factura capitalizada, con el aviso en %s salen %i', async (encendido, cuantos) => {
    await fijar('bandeja.avisar_nota_de_factura_capitalizada', encendido);
    const { notaId } = await facturaConNota(true);
    const pedido = { motivo: 'No aplica', conceptoDeGastoId: p.conceptoDeGastoId };

    const respuesta = await p.e.cuenta.propietario.post(`${RUTA_BANDEJA}/${notaId}/descartar`, pedido);

    exigir(respuesta);
    const deLaFactura = (respuesta.cuerpo.avisos as string[]).filter((aviso) =>
      aviso.startsWith('La factura de esta nota ya está en un activo.'),
    );
    expect(deLaFactura).toHaveLength(cuantos);
  });
});
