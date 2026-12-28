import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;

/** Inserta como propietario (sin RLS) para probar las reglas de las tablas, no las de la aplicación. */
const insertar = (tabla: string, columnas: Record<string, unknown>) => {
  const nombres = Object.keys(columnas);
  const marcas = nombres.map((_, posicion) => `$${posicion + 1}`).join(', ');
  return comoPropietario(
    `insert into ganaderia.${tabla} (empresa_id, ${nombres.join(', ')}) values ('${cuenta.empresaId}', ${marcas})`,
    Object.values(columnas),
  );
};

const establecimiento = (cambios: Record<string, unknown> = {}) => ({
  localidad_id: localidadId,
  especies: ['bovino'],
  tenencia: 'propia',
  inscrito_en_maga: false,
  ...cambios,
});

const producto = (cambios: Record<string, unknown> = {}) => ({
  nombre: `Producto ${randomUUID()}`,
  tipo: 'vacuna',
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Tablas', usuario: 'propietariotablas', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'TAB-1');
});

describe('las reglas de las tablas de Ganadería', () => {
  it('establecimientos: CUE de 13 dígitos, inscripción con fecha, titular si no es propia y especies del catálogo', async () => {
    const invalidos = [
      establecimiento({ cue: '12345' }),
      establecimiento({ inscrito_en_maga: true }),
      establecimiento({ fecha_de_inscripcion: '2026-01-01' }),
      establecimiento({ tenencia: 'arrendada' }),
      establecimiento({ tenencia: 'comodato', titular: 'X' }),
      establecimiento({ especies: ['dragon'] }),
      establecimiento({ titular: ' con espacios ' }),
    ];

    for (const fila of invalidos) await expect(insertar('establecimientos', fila)).rejects.toThrow(/check constraint/);
    await expect(insertar('establecimientos', establecimiento())).resolves.toEqual([]);
  });

  it('establecimientos: una finca de otra empresa no se puede ligar (llave compuesta con la empresa)', async () => {
    const localidadAjena = randomUUID();

    await expect(insertar('establecimientos', establecimiento({ localidad_id: localidadAjena }))).rejects.toThrow(
      /foreign key/,
    );
  });

  it('razas: la especie es una de las nueve y el nombre no repite aunque cambien las mayúsculas', async () => {
    await insertar('razas', { nombre: 'Brahman', especie: 'bovino' });

    await expect(insertar('razas', { nombre: 'Rara', especie: 'dragon' })).rejects.toThrow(/check constraint/);
    await expect(insertar('razas', { nombre: 'BRAHMÁN', especie: 'bovino' })).rejects.toThrow(/duplicate key/);
    await expect(insertar('razas', { nombre: 'Brahman', especie: 'bubalino' })).resolves.toEqual([]);
  });

  it('productos sanitarios: retiro de 0 a 365 días, dosis positiva con su unidad, tipo y unidad del catálogo', async () => {
    const invalidos = [
      producto({ dias_de_retiro_de_leche: 366 }),
      producto({ dias_de_retiro_de_carne: -1 }),
      producto({ dosis_sugerida: '0' }),
      producto({ dosis_sugerida: '1.5' }),
      producto({ unidad_de_dosis: 'ml' }),
      producto({ dosis_sugerida: '1', unidad_de_dosis: 'galón' }),
      producto({ tipo: 'milagro' }),
    ];

    for (const fila of invalidos)
      await expect(insertar('productos_sanitarios', fila)).rejects.toThrow(/check constraint/);
    await expect(
      insertar('productos_sanitarios', producto({ dosis_sugerida: '1.5', unidad_de_dosis: 'ml' })),
    ).resolves.toEqual([]);
  });

  it('productos sanitarios: un artículo que no existe en la empresa no se puede ligar', async () => {
    await expect(insertar('productos_sanitarios', producto({ articulo_id: randomUUID() }))).rejects.toThrow(
      /foreign key/,
    );
  });

  it('fierros: los textos van recortados y el nombre no repite', async () => {
    await insertar('fierros', { nombre: 'La Cruz' });

    await expect(insertar('fierros', { nombre: ' otro ' })).rejects.toThrow(/check constraint/);
    await expect(insertar('fierros', { nombre: 'la cruz' })).rejects.toThrow(/duplicate key/);
    await expect(insertar('fierros', { nombre: 'Otro', numero_de_registro: ' 1 ' })).rejects.toThrow(
      /check constraint/,
    );
  });

  it('pesajes: peso positivo, método y condición válidos, un pesaje por animal y día, una clave por empresa', async () => {
    const alta = { arete: 'TAB-P1', especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' };
    const datos = { ...alta, fechaDeNacimiento: '2022-03-01', fechaDeAlta: '2026-09-01', localidadId };
    const animalId = (await cuenta.propietario.post('/api/ganaderia/animales', datos)).cuerpo.animal.id as string;
    const pesaje = (cambios: Record<string, unknown> = {}) => ({
      animal_id: animalId,
      fecha: '2026-10-01',
      peso_kg: 400,
      metodo: 'bascula',
      ...cambios,
    });
    const clave = randomUUID();

    await insertar('pesajes', pesaje());
    await expect(insertar('pesajes', pesaje({ fecha: '2026-10-02', peso_kg: 0 }))).rejects.toThrow(/check constraint/);
    await expect(insertar('pesajes', pesaje({ fecha: '2026-10-02', metodo: 'ojo' }))).rejects.toThrow(
      /check constraint/,
    );
    await expect(insertar('pesajes', pesaje({ fecha: '2026-10-02', condicion_corporal: 6 }))).rejects.toThrow(
      /check constraint/,
    );
    await expect(insertar('pesajes', pesaje())).rejects.toThrow(/pesajes_animal_fecha_unico/);
    await insertar('pesajes', pesaje({ fecha: '2026-10-03', clave_de_captura: clave }));
    await expect(insertar('pesajes', pesaje({ fecha: '2026-10-04', clave_de_captura: clave }))).rejects.toThrow(
      /pesajes_clave_de_captura_unica/,
    );
    await insertar('pesajes', pesaje({ fecha: '2026-10-05', jornada_id: null }));
  });

  it('pesajes de lote: cabezas y peso positivos y un pesaje por lote y día', async () => {
    const lote = { codigo: 'TAB-L1', nombre: 'Lote', localidadId, especie: 'bovino', finalidad: 'levante' };
    const loteId = (await cuenta.propietario.post('/api/ganaderia/lotes', { ...lote, fechaDeInicio: '2026-09-01' }))
      .cuerpo.id as string;
    const pesaje = (cambios: Record<string, unknown> = {}) => ({
      lote_id: loteId,
      fecha: '2026-10-01',
      cabezas_pesadas: 10,
      peso_total_kg: 3000,
      ...cambios,
    });

    await insertar('pesajes_de_lote', pesaje());
    await expect(insertar('pesajes_de_lote', pesaje({ fecha: '2026-10-02', cabezas_pesadas: 0 }))).rejects.toThrow(
      /check constraint/,
    );
    await expect(insertar('pesajes_de_lote', pesaje({ fecha: '2026-10-02', peso_total_kg: 0 }))).rejects.toThrow(
      /check constraint/,
    );
    await expect(insertar('pesajes_de_lote', pesaje())).rejects.toThrow(/pesajes_de_lote_lote_fecha_unico/);
  });

  it('aplicaciones: dosis con unidad, vía válida, retiro desde la fecha, anulación completa y una clave por empresa', async () => {
    const alta = { arete: 'TAB-A1', especie: 'bovino', sexo: 'hembra', proposito: 'cria', categoria: 'vaca' };
    const datos = { ...alta, fechaDeNacimiento: '2022-03-01', fechaDeAlta: '2026-09-01', localidadId };
    const animalId = (await cuenta.propietario.post('/api/ganaderia/animales', datos)).cuerpo.animal.id as string;
    const productoId = (
      await cuenta.propietario.post('/api/ganaderia/productos-sanitarios', {
        nombre: 'Tablas AP',
        tipo: 'vacuna',
        diasDeRetiroDeLeche: 0,
        diasDeRetiroDeCarne: 0,
      })
    ).cuerpo.id as string;
    const aplicacion = (cambios: Record<string, unknown> = {}) => ({
      animal_id: animalId,
      producto_id: productoId,
      fecha: '2026-10-01',
      ...cambios,
    });
    const clave = randomUUID();
    const invalidas = [
      aplicacion({ dosis: 5 }),
      aplicacion({ unidad_de_dosis: 'ml' }),
      aplicacion({ dosis: 0, unidad_de_dosis: 'ml' }),
      aplicacion({ via: 'nasal' }),
      aplicacion({ retiro_de_carne_hasta: '2026-09-30' }),
      aplicacion({ retiro_de_leche_hasta: '2026-09-30' }),
      aplicacion({ estado: 'anulada' }),
      aplicacion({ estado: 'otro' }),
      aplicacion({ motivo: '' }),
    ];

    await insertar('aplicaciones', aplicacion({ dosis: 5, unidad_de_dosis: 'ml', via: 'oral' }));
    for (const fila of invalidas) await expect(insertar('aplicaciones', fila)).rejects.toThrow(/check constraint/);
    await insertar('aplicaciones', aplicacion({ clave_de_captura: clave }));
    await expect(insertar('aplicaciones', aplicacion({ clave_de_captura: clave }))).rejects.toThrow(
      /aplicaciones_clave_de_captura_unica/,
    );
  });

  it('todas las tablas tienen seguridad por filas', async () => {
    const tablas = await comoPropietario<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'ganaderia' and c.relkind = 'r' order by 1`,
      [],
    );

    expect(tablas.map(({ relname }) => relname)).toEqual([
      'animales',
      'animales_contados',
      'animales_en_lotes',
      'aplicaciones',
      'bajas',
      'cambios_de_identificacion',
      'categorias_de_animales',
      'cierres',
      'compras',
      'conteos',
      'controles_lecheros',
      'destetes_de_camada',
      'diagnosticos',
      'documentos_de_respaldo',
      'entregas_de_leche',
      'establecimientos',
      'fierros',
      'fierros_de_animales',
      'instalaciones',
      'jornadas',
      'lactancias',
      'lineas_de_compras',
      'lineas_de_conteo',
      'lotes',
      'movimientos_de_lote',
      'ordenos',
      'partos',
      'pesajes',
      'pesajes_de_lote',
      'potreros',
      'productos_sanitarios',
      'propiedades_de_animales',
      'razas',
      'razas_sembradas',
      'registros_diarios',
      'servicios',
      'suministros',
      'traslados',
      'ubicaciones',
      'ventas',
    ]);
    expect(tablas.every(({ relrowsecurity }) => relrowsecurity)).toBe(true);
  });
});
