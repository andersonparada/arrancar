/** Lo que el ajuste dice de la factura y el soporte de sus faltantes (INV-SF), con la base real. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  AJUSTES,
  aprobarAjuste,
  fijarRegimenDeIva,
  fijarVariable,
  prepararAjustes,
  registrarAjuste,
  type EscenarioDeAjustesApi,
} from './soporte/escenario-de-ajustes.js';
import { haceDias, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional } from './soporte/escenario-de-notas.js';
import { prepararRecepciones, RUTA_COSTOS_ADICIONALES } from './soporte/escenario-de-recepciones.js';

const entorno = usarEntornoApi();

const obtener = async (cliente: EscenarioDeAjustesApi['aprobador'], ajusteId: string) =>
  (await cliente.get(`${AJUSTES}/${ajusteId}`)).cuerpo;

describe('débito fiscal y estado de la factura', () => {
  let a: EscenarioDeAjustesApi;

  async function faltanteAprobado() {
    const registrado = await registrarAjuste(a.e.cuenta.propietario, {
      bodegaId: a.e.bodegaId,
      fecha: '2026-03-05',
      lineas: [{ articuloId: a.e.articuloId, cantidad: '-2' }],
    });
    const aprobado = await aprobarAjuste(a.aprobador, registrado.cuerpo.id);
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    return aprobado.cuerpo;
  }

  const pendientes = async () =>
    (await a.aprobador.get(`${AJUSTES}?factura=pendiente`)).cuerpo.map((ajuste: { id: string }) => ajuste.id);

  beforeAll(async () => {
    a = await prepararAjustes(entorno, 'facturadelfaltante');
  });

  it('sin datos fiscales se asume el general y el faltante queda pendiente, con su costo', async () => {
    const ajuste = await faltanteAprobado();

    expect(ajuste).toMatchObject({
      generaDebitoFiscal: true,
      sinDatosFiscales: true,
      facturasPendientes: 1,
      faltantesConSoporte: 0,
      faltantesSinSoporte: 1,
    });
    expect(ajuste.lineas[0]).toMatchObject({ factura: { estado: 'pendiente' }, costoPorFacturar: '4.00' });
    expect(await pendientes()).toContain(ajuste.id);
    const sinCostos = await obtener(a.sinCostos, ajuste.id);
    expect(sinCostos.lineas[0]).toMatchObject({ costoPorFacturar: null, admiteNoFacturarse: false });
  });

  it('a un pequeño contribuyente no le aparece marca ni pendiente', async () => {
    await fijarRegimenDeIva(a.e, 'pequeno_contribuyente');
    const ajuste = await faltanteAprobado();

    expect(ajuste).toMatchObject({ generaDebitoFiscal: false, sinDatosFiscales: false, facturasPendientes: 0 });
    expect(ajuste.lineas[0]).toMatchObject({ factura: { estado: 'no_aplica' }, costoPorFacturar: null });
    expect(await pendientes()).not.toContain(ajuste.id);
    const consulta = await a.e.cuenta.propietario.get(`${AJUSTES}/debito-fiscal?fecha=2026-03-05`);
    expect(consulta.cuerpo).toEqual({ generaDebitoFiscal: false, sinDatosFiscales: false });
  });
});

describe('costo por facturar con un flete repartido a la salida', () => {
  it('suma el flete vigente y deja de sumarlo al anularlo', async () => {
    instalarDestinoFalso();
    const e = await prepararRecepciones(entorno, 'facturaflete');
    const propietario = e.cuenta.propietario;
    const articuloId = await crearArticulo(propietario, e.referencias);
    const compra = await comprar(e, articuloId, { cantidad: '10', costo: 200 });
    const registrado = await registrarAjuste(propietario, {
      bodegaId: e.bodegaId,
      fecha: haceDias(8),
      lineas: [{ articuloId, cantidad: '-4' }],
    });
    const ajusteId = registrado.cuerpo.id as string;
    await fijarVariable(entorno, e, { clave: 'inventarios.ajustes.aprobar_lo_propio', valor: true });
    expect((await aprobarAjuste(propietario, ajusteId)).estado).toBe(200);
    const porFacturar = async () => (await obtener(propietario, ajusteId)).lineas[0].costoPorFacturar;

    const antes = await porFacturar();
    const flete = await costoAdicional(e, { entradaIds: [compra.entradaId], monto: '30.00' });
    const conFlete = await porFacturar();
    await propietario.post(`${RUTA_COSTOS_ADICIONALES}/${flete.cuerpo.id}/anular`, { motivo: 'Error' });

    expect([antes, conFlete, await porFacturar()]).toEqual(['80.00', '92.00', '80.00']);
  });
});

describe('cambio de régimen con ajustes de antes y de después', () => {
  it('cada faltante responde al régimen de su fecha', async () => {
    const a = await prepararAjustes(entorno, 'cambioderegimen');
    const { propietario, empresaId } = a.e.cuenta;
    const faltante = async (fecha: string) => {
      const lineas = [{ articuloId: a.e.articuloId, cantidad: '-1' }];
      const registrado = await registrarAjuste(propietario, { bodegaId: a.e.bodegaId, fecha, lineas });
      expect((await aprobarAjuste(a.aprobador, registrado.cuerpo.id)).estado).toBe(200);
      return registrado.cuerpo.id as string;
    };
    await fijarRegimenDeIva(a.e, 'general');
    const antes = await faltante('2026-03-05');
    const cambio = await propietario.put(`/api/empresas/${empresaId}`, {
      nombre: 'Empresa de ajustes',
      secciones: {
        'libro-de-compras': {
          tipoDePersona: 'juridica',
          regimenIva: 'pequeno_contribuyente',
          vigenteDesde: '2026-04-01',
        },
      },
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
    const despues = await faltante('2026-04-06');

    expect(await obtener(propietario, antes)).toMatchObject({ generaDebitoFiscal: true, facturasPendientes: 1 });
    expect(await obtener(propietario, despues)).toMatchObject({ generaDebitoFiscal: false, facturasPendientes: 0 });
  });
});
