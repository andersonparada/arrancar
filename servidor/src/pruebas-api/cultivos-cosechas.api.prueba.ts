import { beforeAll, describe, expect, it } from 'vitest';
import { auditoriaDe, crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada, kardexDe } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/cosechas';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let referencias: ReferenciasDeArticulo;
let bodegaId = '';
let maizId = '';
let contador = 0;

/** Un ciclo con Q20.00 de insumos cargados, listo para cosechar. */
async function cicloConCosto(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `CS-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `COS-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const insumoId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: `Rubro ${contador}`, orden: 1, activo: true });
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    cicloId,
    fecha: '2026-05-10',
    bodegaId,
    rubroId: rubro.cuerpo.id,
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  return cicloId;
}

/** Un ciclo sin ningún costo: su primera cosecha entra a costo cero y no deja fila en el auxiliar. */
async function cicloSinCosto(): Promise<{ cicloId: string; parcelaId: string }> {
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `CS-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, { codigo: `COS-${contador}` }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return { cicloId: creado.cuerpo.id as string, parcelaId };
}

const cuerpoDeCosecha = (cicloId: string, cambios: Record<string, unknown> = {}) => ({
  cicloId,
  fecha: '2026-09-15',
  bodegaId,
  renglones: [{ articuloId: maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  ...cambios,
});

const existenciaDe = async (articuloId: string) =>
  ((await kardexDe(propietario, articuloId)).renglones.at(-1) as { saldoCantidad: string }).saldoCantidad;

beforeAll(async () => {
  escenario = await armarEscenarioDeSiembras(entorno, 'propietariocosechas');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  maizId = await crearArticuloDe(escenario.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${escenario.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('cosechas por API', () => {
  it('meten el producto a la bodega con el costo del ciclo, descargan el auxiliar y ponen el ciclo en curso', async () => {
    const cicloId = await cicloConCosto();

    const creada = await propietario.post(RUTA, cuerpoDeCosecha(cicloId));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({ estado: 'vigente', valuacion: 'costo', costoTotal: '20.00' });
    expect(creada.cuerpo.renglones[0]).toMatchObject({ cantidad: '50.0000', costo: '20.00' });
    expect(await existenciaDe(maizId)).toBe('50.0000');
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(costos.filas.map((f: { origen: string }) => f.origen).sort()).toEqual(['cosecha', 'insumos']);
    expect(costos).toMatchObject({ costoReal: '20.00', pasoABodega: '20.00', quedaEnElCiclo: '0.00' });
    const documento = await propietario.get(`/api/inventarios/documentos/${creada.cuerpo.documentoDeInventarioId}`);
    expect(documento.cuerpo).toMatchObject({ moduloDeOrigen: 'cultivos', documentoDeOrigenId: creada.cuerpo.id });
  });

  it('un producto que no es del cultivo, la fecha futura y la forma mala se rechazan sin tocar la bodega', async () => {
    const cicloId = await cicloConCosto();
    const ajeno = await crearArticuloDe(escenario.cuenta, referencias, {
      tipoDeInventario: 'producto_terminado',
      manejaLotes: true,
    });

    const deOtro = await propietario.post(
      RUTA,
      cuerpoDeCosecha(cicloId, { renglones: [{ articuloId: ajeno, cantidad: '5' }] }),
    );
    const futura = await propietario.post(RUTA, cuerpoDeCosecha(cicloId, { fecha: '2999-01-01' }));
    const vacia = await propietario.post(RUTA, cuerpoDeCosecha(cicloId, { renglones: [] }));

    expect(deOtro.cuerpo.error.codigo).toBe('producto_no_es_del_cultivo');
    expect(futura.cuerpo.error.codigo).toBe('fecha_de_cosecha_invalida');
    expect(vacia.estado).toBe(400);
    expect((await propietario.get(`${RUTA}?cicloId=${cicloId}`)).cuerpo).toEqual([]);
  });

  it('una cosecha con fecha anterior a otra no absorbe más de lo que hoy queda en proceso', async () => {
    const cicloId = await cicloConCosto();
    const primera = await propietario.post(RUTA, cuerpoDeCosecha(cicloId));

    const anterior = await propietario.post(RUTA, cuerpoDeCosecha(cicloId, { fecha: '2026-09-01' }));

    expect(primera.cuerpo.costoTotal).toBe('20.00');
    expect(anterior.estado, JSON.stringify(anterior.cuerpo)).toBe(201);
    expect(anterior.cuerpo.costoTotal).toBe('0.00');
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    const saldo = costos.filas.reduce((suma: number, f: { monto: string }) => suma + Number(f.monto), 0);
    expect(saldo).toBe(0);
  });

  it('anular saca el producto de la bodega, agrega la fila contraria y deja el rastro', async () => {
    const cicloId = await cicloConCosto();
    const creada = await propietario.post(RUTA, cuerpoDeCosecha(cicloId));
    const antes = await existenciaDe(maizId);

    const anulada = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'Se pesó mal' });
    const otra = await propietario.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'otra vez' });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(anulada.cuerpo).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se pesó mal' });
    expect(Number(await existenciaDe(maizId))).toBe(Number(antes) - 50);
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(costos).toMatchObject({ costoReal: '20.00', pasoABodega: '0.00', quedaEnElCiclo: '20.00' });
    expect(otra.cuerpo.error.codigo).toBe('cosecha_ya_anulada');
    expect(await auditoriaDe(creada.cuerpo.id)).toEqual([{ accion: 'anular', recurso: 'cultivos.cosechas' }]);
  });

  it('quien no tiene los permisos de cosechas recibe 403', async () => {
    const sinPermisos = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
      nombres: 'Sin',
      apellidos: 'Cosechas',
      permisos: ['cultivos.ciclos.ver'],
    });

    expect((await sinPermisos.get(RUTA)).estado).toBe(403);
    expect((await sinPermisos.post(RUTA, cuerpoDeCosecha(crypto.randomUUID()))).estado).toBe(403);
  });

  it('un ciclo con una cosecha de costo cero no se puede dividir mientras la cosecha esté vigente', async () => {
    const { cicloId, parcelaId } = await cicloSinCosto();
    const cosecha = await propietario.post(RUTA, cuerpoDeCosecha(cicloId));
    const dividir = () =>
      propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
        fecha: '2026-09-20',
        codigo: `DIV-COS-${contador}`,
        nombre: 'Maíz para silo',
        parcelas: [{ parcelaId, cantidad: '0.25', unidad: 'manzana' }],
      });

    expect(cosecha.cuerpo.costoTotal).toBe('0.00');
    const rechazada = await dividir();
    await propietario.post(`${RUTA}/${cosecha.cuerpo.id}/anular`, { motivo: 'Prueba de la división' });
    const permitida = await dividir();

    expect(rechazada.cuerpo.error.codigo).toBe('ciclo_con_cosechas');
    expect(permitida.estado, JSON.stringify(permitida.cuerpo)).toBe(201);
  });

  it('el frijol de la milpa se cosecha solo, a su valor neto como tope, y el principal debe tener precio', async () => {
    const frijolId = await crearArticuloDe(escenario.cuenta, referencias, {
      tipoDeInventario: 'producto_terminado',
      manejaLotes: true,
    });
    const ruta = `/api/cultivos/cultivos/${escenario.anualId}/productos`;
    const maiz = { articuloId: maizId, papel: 'principal', cuentaEnProduccion: true };
    const frijol = { articuloId: frijolId, papel: 'coproducto', cuentaEnProduccion: false, precioDeReferencia: '0.20' };

    const sinPrecio = await propietario.put(ruta, { productos: [maiz, frijol] });
    const conPrecio = await propietario.put(ruta, { productos: [{ ...maiz, precioDeReferencia: '10' }, frijol] });
    const cicloId = await cicloConCosto();
    const sola = await propietario.post(
      RUTA,
      cuerpoDeCosecha(cicloId, { renglones: [{ articuloId: frijolId, cantidad: '5', metodoDeMedicion: 'bascula' }] }),
    );

    expect(sinPrecio.estado).toBe(400);
    expect(conPrecio.estado, JSON.stringify(conPrecio.cuerpo)).toBe(200);
    expect(sola.estado, JSON.stringify(sola.cuerpo)).toBe(201);
    expect(sola.cuerpo.costoTotal).toBe('1.00');
    const costos = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo;
    expect(costos.filas.map((f: { origen: string }) => f.origen).sort()).toEqual(['cosecha', 'insumos']);
  });
});
