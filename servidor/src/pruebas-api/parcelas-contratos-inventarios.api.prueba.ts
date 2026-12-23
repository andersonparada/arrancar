/**
 * CU-5de: el artículo y la unidad de Inventarios del contrato con renta en especie: registro, restricciones de la base,
 * Excel, catálogos, la variable `parcelas.contratos.pedir_articulo` y lo que no se puede eliminar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import { filasDeExcel, importarExcel, libroConFilas } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { crearLocalidadDePrueba, tipoDeParcelaDePrueba } from './soporte/escenario-de-parcelas.js';
import {
  RUTA_DE_CONTRATOS as RUTA,
  crearParcelaDePrueba,
  crearTerceroDePrueba,
  cuerpoDeContrato,
} from './soporte/escenario-de-contratos.js';
import { CONDICIONES_EN_ESPECIE } from './soporte/escenario-de-renta-en-especie.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; contraparteId: string; parcelaIds: string[] };
let parcelas: { localidadId: string; tipoId: string };
let referencias: Awaited<ReturnType<typeof crearReferencias>>;
let articuloId = '';
let unidadId = '';
let contador = 0;

const nuevaUnidad = async (nombre: string, simbolo: string): Promise<string> => {
  const creada = await cuenta.propietario.post('/api/inventarios/unidades', { nombre, simbolo, magnitud: 'empaque' });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
};

const registrar = async (cambios: Record<string, unknown> = {}, cliente: ClienteApi = cuenta.propietario) => {
  contador += 1;
  const parcelaIds = [await crearParcelaDePrueba(cuenta.propietario, parcelas, `CI-${contador}`)];
  return cliente.post(RUTA, cuerpoDeContrato({ ...base, parcelaIds }, { ...CONDICIONES_EN_ESPECIE, ...cambios }));
};

/** La configuración es solo de soporte, con la empresa activa. */
const exigirElArticulo = (valor: string) =>
  entorno.soporte.put('/api/configuracion/parcelas.contratos.pedir_articulo', { nivel: 'empresa', valor });

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Contratos con artículo',
    usuario: 'duenoconarticulo',
    modulos: ['terceros', 'parcelas', 'inventarios'],
  });
  parcelas = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'CIN-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
  base = {
    localidadId: parcelas.localidadId,
    contraparteId: await crearTerceroDePrueba(cuenta.propietario, 'Arrendador del maíz'),
    parcelaIds: [],
  };
  referencias = await crearReferencias(cuenta.propietario);
  articuloId = await crearArticuloDe(cuenta, referencias, { tipoDeInventario: 'producto_terminado' });
  unidadId = await nuevaUnidad('Quintal corto', 'qqc');
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
});

describe('registrar un contrato con artículo y unidad de Inventarios', () => {
  it('guarda ambos, con sus nombres, y el texto de la unidad sale de la unidad elegida', async () => {
    const creado = await registrar({ articuloId, unidadDeEspecieId: unidadId, unidadDeEspecie: 'lo que sea' });

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ articuloId, unidadDeEspecieId: unidadId, unidadDeEspecie: 'Quintal corto' });
    expect(creado.cuerpo.articuloNombre).toEqual(expect.any(String));
    expect(creado.cuerpo.unidadDeEspecieNombre).toBe('Quintal corto');
  });

  it('con un nombre de más de 30 caracteres escribe el símbolo', async () => {
    const larga = await nuevaUnidad('Quintal de maíz desgranado y secado', 'qqm');

    const creado = await registrar({ unidadDeEspecieId: larga, unidadDeEspecie: null });

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo.unidadDeEspecie).toBe('qqm');
  });

  it('rechaza lo que no es un registro activo de la empresa, y marca el campo', async () => {
    const inexistente = await registrar({ articuloId: crypto.randomUUID() });
    const sinUnidad = await registrar({ unidadDeEspecieId: crypto.randomUUID() });

    expect(inexistente.cuerpo.error).toMatchObject({
      codigo: 'eleccion_de_inventarios_invalida',
      detalles: { campo: 'articuloId' },
    });
    expect(sinUnidad.cuerpo.error).toMatchObject({ detalles: { campo: 'unidadDeEspecieId' } });
  });

  it('en dinero no guarda artículo ni unidad', async () => {
    const creado = await registrar({
      ...{ formaDeRenta: 'dinero', montoPorPeriodo: '100', moneda: 'GTQ', montoIncluyeIva: false },
      ...{ cantidadPorPeriodo: null, unidadDeEspecie: null, producto: null },
      ...{ articuloId, unidadDeEspecieId: unidadId },
    });

    expect(creado.cuerpo).toMatchObject({ articuloId: null, unidadDeEspecieId: null });
  });
});

describe('la variable pedir_articulo y los catálogos', () => {
  it('obligatorio exige el artículo y la unidad a lo que Cultivos devenga, y nada a lo demás', async () => {
    await exigirElArticulo('obligatorio');

    const sinArticulo = await registrar();
    const sinUnidad = await registrar({ articuloId });
    const otorgado = await registrar({ lado: 'otorgado', abrirUsoCedido: false });
    const aparceria = await registrar({ clase: 'aparceria' });
    await exigirElArticulo('opcional');

    expect(sinArticulo.cuerpo.error).toMatchObject({
      codigo: 'falta_elegir_de_inventarios',
      detalles: { campo: 'articuloId' },
    });
    expect(sinUnidad.cuerpo.error).toMatchObject({ detalles: { campo: 'unidadDeEspecieId' } });
    expect(otorgado.estado, JSON.stringify(otorgado.cuerpo)).toBe(201);
    expect(aparceria.estado, JSON.stringify(aparceria.cuerpo)).toBe(201);
  });

  it('ofrecen solo lo activo, sin pedir permisos de Inventarios, y nada con no_pedir', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Contratos',
      permisos: ['parcelas.contratos.ver', 'parcelas.contratos.crear'],
    });

    const con = await lector.get('/api/parcelas/contratos/catalogos');
    await exigirElArticulo('no_pedir');
    const sin = await lector.get('/api/parcelas/contratos/catalogos');
    await exigirElArticulo('opcional');

    expect(con.cuerpo.articulos).toContainEqual(expect.objectContaining({ id: articuloId }));
    expect(con.cuerpo.articulos[0]).not.toHaveProperty('costo');
    expect(con.cuerpo.unidades).toContainEqual({ id: unidadId, nombre: 'Quintal corto', simbolo: 'qqc' });
    expect(sin.cuerpo).toMatchObject({ articulos: [], unidades: [] });
  });
});

describe('la base y la eliminación', () => {
  it('los dos check y la llave de la empresa', async () => {
    const { cuerpo } = await registrar({ articuloId });
    const otra = await darDeAltaCuenta(entorno, {
      nombre: 'Otra con artículos',
      usuario: 'duenoajeno',
      modulos: ['inventarios'],
    });
    const ajeno = await crearArticuloDe(otra, await crearReferencias(otra.propietario), {});
    const cambiar = (asignacion: string, valor: string) =>
      comoPropietario(`update parcelas.contratos set ${asignacion} where id = $1`, [cuerpo.id, valor]);

    await expect(cambiar('articulo_id = $2', ajeno)).rejects.toThrow('contratos_articulo_fk');
    await expect(cambiar('unidad_de_especie_id = $2', crypto.randomUUID())).rejects.toThrow(
      'contratos_unidad_de_especie_fk',
    );
    await expect(
      comoPropietario(
        `update parcelas.contratos set forma_de_renta = 'especie_porcentaje', porcentaje_de_cosecha = 10,
          cantidad_por_periodo = null, unidad_de_especie = null, unidad_de_especie_id = $2 where id = $1`,
        [cuerpo.id, unidadId],
      ),
    ).rejects.toThrow('contratos_unidad_de_la_especie');
  });

  it('un artículo o una unidad ligados no se eliminan, con su mensaje', async () => {
    const ligado = await crearArticuloDe(cuenta, referencias, {});
    const unidad = await nuevaUnidad('Arroba de contrato', 'arc');
    await registrar({ articuloId: ligado, unidadDeEspecieId: unidad });

    const articulo = await cuenta.propietario.delete(`/api/inventarios/articulos/${ligado}`);
    const deUnidad = await cuenta.propietario.delete(`/api/inventarios/unidades/${unidad}`);

    expect(articulo.estado).toBe(409);
    expect(articulo.cuerpo.error.mensaje).toContain('contrato de tenencia de Parcelas usa este artículo');
    expect(deUnidad.cuerpo.error.mensaje).toContain('contrato de tenencia de Parcelas usa esta unidad');
  });
});

describe('Excel con artículo y unidad', () => {
  const fila = (codigo: string, extra: Record<string, unknown>) => ({
    Localidad: 'Finca CIN-1',
    Clase: 'Arrendamiento',
    Lado: 'Recibido (la empresa usa la tierra)',
    'Contraparte (NIT o nombre)': 'Arrendador del maíz',
    'Parcelas (códigos separados con «;»)': codigo,
    Inicio: '01/01/2026',
    'Forma de renta': 'Especie: cantidad',
    Periodicidad: 'Mensual',
    'Cantidad por período': 10,
    Producto: 'maíz',
    'IUSI a cargo de': 'Arrendador',
    ...extra,
  });

  it('importa por nombre o símbolo, exporta los nombres y dice la fila de lo que no existe', async () => {
    await crearParcelaDePrueba(cuenta.propietario, parcelas, 'CIX-1');
    const bueno = await libroConFilas(cuenta.propietario, RUTA, [
      fila('CIX-1', { 'Unidad de Inventarios (nombre o símbolo)': 'qqc' }),
    ]);
    const malo = await libroConFilas(cuenta.propietario, RUTA, [
      fila('CIX-1', { 'Artículo de Inventarios': 'No existe' }),
    ]);

    const real = await importarExcel(cuenta.propietario, RUTA, { contenido: bueno, ensayo: false });
    const fallo = await importarExcel(cuenta.propietario, RUTA, { contenido: malo, ensayo: true });
    const exportado = await cuenta.propietario.get(`${RUTA}/exportar`);

    expect(real.cuerpo, JSON.stringify(real.cuerpo)).toMatchObject({ guardado: true });
    expect(JSON.stringify(fallo.cuerpo)).toContain('Artículo de Inventarios');
    expect(JSON.stringify(await filasDeExcel(exportado.cuerpo as Buffer))).toContain('Quintal corto');
  });
});
